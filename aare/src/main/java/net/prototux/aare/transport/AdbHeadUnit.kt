package net.prototux.aare.transport

import android.net.LocalServerSocket
import android.net.LocalSocket
import android.net.LocalSocketAddress
import net.prototux.aare.DiagLog
import net.prototux.aare.aap.Transport
import java.io.IOException
import kotlin.concurrent.thread

/**
 * Where a pretend car on a computer connects, over a USB cable: `adb forward tcp:5277 localabstract:aare_hu`.
 * A unix socket, which nothing on a network can reach, and only adb is let in. Takes one connection.
 */
class AdbHeadUnit(private val onConnection: (Transport) -> Unit) : AutoCloseable {
    private val server = LocalServerSocket(NAME)
    @Volatile private var isClosed = false

    init {
        thread(name = "adb-head-unit", isDaemon = true) {
            while (!isClosed) {
                val socket = try {
                    server.accept()
                } catch (e: IOException) {
                    if (!isClosed) DiagLog.add("test car: $e")
                    break
                }
                if (isClosed || socket.peerCredentials.uid !in ADB) {
                    socket.close()
                    continue
                }
                onConnection(LocalSocketTransport(socket))
                break
            }
            server.close()
        }
    }

    override fun close() {
        if (isClosed) return
        isClosed = true
        // Closing a server doesn't wake its accept(), and a connection does.
        try {
            LocalSocket().use { it.connect(LocalSocketAddress(NAME)) }
        } catch (_: IOException) {
            // It has had its connection, and is closed already.
        }
    }

    private companion object {
        const val NAME = "aare_hu"

        /** The shell, or root on an emulator. */
        val ADB = setOf(0, 2000)
    }
}
