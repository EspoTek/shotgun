package net.prototux.aare.auto

import android.content.Context
import android.os.RemoteException
import android.os.SystemClock
import net.prototux.aare.DiagLog
import net.prototux.aare.privileged.HelperBinding
import net.prototux.aare.privileged.HelperLease
import net.prototux.aare.privileged.Privileged
import net.prototux.aare.privileged.ShizukuHelper
import java.io.IOException
import java.net.ConnectException
import java.net.InetSocketAddress
import java.net.Socket

/**
 * Google's Android Auto, waiting for a car on this phone: [AutoService] switches it on, and off again with [close]. All of it blocks.
 */
internal class Auto(context: Context) : AutoCloseable {
    // Held for as long as the map is there: what the helper keeps for it goes when the helper does.
    private val service = lease.acquire(context) ?: throw IOException("Shizuku is off")

    internal fun <T> ask(what: (IAuto) -> T): T = try {
        what(service)
    } catch (e: RemoteException) {
        throw IOException("Shizuku stopped", e)
    } catch (e: IllegalStateException) {
        throw IOException(e.message, e)
    }

    init {
        ask(IAuto::start)?.let {
            lease.release(service)
            throw IOException(it)
        }
    }

    /** It listens a moment after it was told to. */
    fun connect(): Socket {
        val until = SystemClock.elapsedRealtime() + LISTENS_MS
        while (true) {
            val socket = Socket()
            try {
                socket.connect(InetSocketAddress("127.0.0.1", PORT), 1000)
                return socket
            } catch (e: ConnectException) {
                socket.close()
                if (SystemClock.elapsedRealtime() > until) throw e
                SystemClock.sleep(50)
            }
        }
    }

    override fun close() = try {
        ask(IAuto::stop)
    } finally {
        lease.release(service)
    }

    private companion object {
        const val PORT = 5277
        const val LISTENS_MS = 4_000L

        val lease = HelperLease<Context, IAuto>(
            newBinding = { context -> HelperBinding(ShizukuHelper(ShizukuHelper.args(context, AutoService::class.java, "auto"), IAuto.Stub::asInterface, remove = true)) {} },
            timeoutMs = 8_000,
            available = { Privileged.now() },
            onFailed = { DiagLog.add("map: the helper didn't start") },
        )
    }
}
