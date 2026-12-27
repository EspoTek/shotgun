package com.espotek.shotgun.router

import android.content.Context
import android.os.ParcelFileDescriptor
import android.os.RemoteException
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import android.system.StructPollfd
import android.util.Log
import com.espotek.shotgun.App
import net.prototux.aare.privileged.HelperBinding
import net.prototux.aare.privileged.HelperLease
import net.prototux.aare.privileged.Privileged
import net.prototux.aare.privileged.ShizukuHelper
import okhttp3.Dns
import okhttp3.OkHttpClient
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketAddress
import java.net.SocketTimeoutException
import javax.net.SocketFactory
import kotlin.concurrent.thread
import kotlin.system.exitProcess

/**
 * The owner's own machines, over Tailscale, although Android keeps this app off it. It has to: an app that is in a VPN may not use the
 * car's Wi-Fi, so in Tailscale's settings this one is left out. The shell isn't, so [TailnetService] makes the connection, by way of
 * Shizuku, and passes everything on through pipes: Android lets no app have a socket of the shell's.
 */
object Tailnet {
    private val lease = HelperLease<Context, ITailnet>(
        newBinding = { context -> HelperBinding(ShizukuHelper(ShizukuHelper.args(context, TailnetService::class.java, "tailnet"), ITailnet.Stub::asInterface, remove = false)) {} },
        timeoutMs = 8_000,
        available = { Privileged.now() },
        onFailed = {},
    )

    /** Whether [host] is one of those machines, by its address or its name. */
    fun has(host: String) = host.endsWith(".ts.net") || host.split('.').map { it.toUByteOrNull()?.toByte() }.let { parts -> null !in parts && isTailnet(parts.filterNotNull().toByteArray()) }

    /** For an [OkHttpClient] that talks to them. The names are looked up where the connection is made. */
    fun through(app: App): OkHttpClient.Builder.() -> OkHttpClient.Builder = {
        dns(object : Dns {
            override fun lookup(hostname: String) = listOf(InetAddress.getByAddress(hostname, ByteArray(4)))
        }).socketFactory(Sockets(app))
    }

    private fun connect(app: App, host: String, port: Int, timeoutMs: Int, say: ParcelFileDescriptor, hear: ParcelFileDescriptor) {
        val service = lease.acquire(app) ?: throw IOException("Shizuku is off")
        try {
            service.connect(host, port, timeoutMs, say, hear)
        } catch (e: IllegalStateException) {
            throw IOException(e.message, e)
        } catch (e: RemoteException) {
            throw IOException("Shizuku stopped", e)
        } finally {
            lease.release(service)
        }
    }

    private class Sockets(private val app: App) : SocketFactory() {
        override fun createSocket(): Socket = Handed(app)
        override fun createSocket(host: String, port: Int) = no()
        override fun createSocket(host: String, port: Int, localHost: InetAddress, localPort: Int) = no()
        override fun createSocket(host: InetAddress, port: Int) = no()
        override fun createSocket(address: InetAddress, port: Int, localAddress: InetAddress, localPort: Int) = no()
        private fun no(): Socket = throw UnsupportedOperationException("OkHttp makes them without an address")
    }

    /** Waits for something to read as long as [patience] says, in ms, or for ever when that is 0, as a socket's own does. A pipe alone never gives up. */
    private class Hearing(private val pipe: ParcelFileDescriptor.AutoCloseInputStream, private val patience: () -> Int) : InputStream() {
        override fun read() = ByteArray(1).let { if (read(it, 0, 1) < 0) -1 else it[0].toInt() and 0xff }

        override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
            val waiting = StructPollfd().apply {
                fd = pipe.fd
                events = OsConstants.POLLIN.toShort()
            }
            val ready = try {
                Os.poll(arrayOf(waiting), patience().let { if (it == 0) -1 else it })
            } catch (e: ErrnoException) {
                throw IOException(e)
            }
            if (ready == 0) throw SocketTimeoutException("Nothing came")
            return pipe.read(buffer, offset, length)
        }

        override fun close() = pipe.close()
    }

    /**
     * What OkHttp uses of a socket, with the socket itself in the helper. OkHttp closes it when it has waited long enough for an answer. But before it
     * uses one again that has been idle for ten seconds, it asks it for a read of one millisecond, and nothing would ever end that but this.
     */
    private class Handed(private val app: App) : Socket() {
        private class Pipes(val say: ParcelFileDescriptor.AutoCloseOutputStream, val hear: Hearing)

        @Volatile private var pipes: Pipes? = null
        @Volatile private var isOver = false
        @Volatile private var patience = 0
        private fun open() = pipes ?: throw IOException("It isn't connected")

        override fun connect(endpoint: SocketAddress, timeout: Int) {
            val to = endpoint as InetSocketAddress
            val (theirSay, say) = ParcelFileDescriptor.createPipe()
            val (hear, theirHear) = ParcelFileDescriptor.createPipe()
            val made = Pipes(ParcelFileDescriptor.AutoCloseOutputStream(say), Hearing(ParcelFileDescriptor.AutoCloseInputStream(hear), ::patience))
            try {
                theirSay.use { theirHear.use { connect(app, to.hostName, to.port, timeout, theirSay, theirHear) } }
            } catch (e: IOException) {
                made.say.close()
                made.hear.close()
                throw e
            }
            pipes = made
        }

        override fun getInputStream() = open().hear
        override fun getOutputStream() = open().say
        override fun isConnected() = pipes != null
        override fun isClosed() = isOver
        override fun isInputShutdown() = isOver
        override fun isOutputShutdown() = isOver
        override fun getSoTimeout() = patience
        override fun setSoTimeout(timeout: Int) {
            patience = timeout
        }

        /** The helper sees that nothing more is said and hangs up, and with that a read that waits here ends too. */
        @Synchronized
        override fun close() {
            if (isOver) return
            isOver = true
            pipes?.run {
                say.close()
                hear.close()
            }
        }
    }
}

/** Runs as the shell, not as this app. */
class TailnetService : ITailnet.Stub() {
    override fun destroy() = exitProcess(0)

    override fun connect(host: String, port: Int, timeoutMs: Int, say: ParcelFileDescriptor, hear: ParcelFileDescriptor) {
        val socket = Socket()
        try {
            socket.connect(InetSocketAddress(host, port), timeoutMs)
            // With Tailscale off, whatever network the phone is on would get what follows, in the open. Nothing has been sent yet.
            check(isTailnet(socket.localAddress.address)) { "Tailscale is off" }
        } catch (e: IOException) {
            socket.close()
            // One of the few kinds that reach the app.
            throw IllegalStateException("$host: ${e.message}")
        } catch (e: IllegalStateException) {
            socket.close()
            throw e
        }
        pass(ParcelFileDescriptor.AutoCloseInputStream(say), socket.getOutputStream(), socket)
        pass(socket.getInputStream(), ParcelFileDescriptor.AutoCloseOutputStream(hear), socket)
    }

    /** Until either side has nothing more, or has gone; then all of it is over. */
    private fun pass(from: InputStream, to: OutputStream, socket: Socket) = thread(name = "tailnet", isDaemon = true) {
        try {
            from.use { to.use { from.copyTo(to) } }
        } catch (e: IOException) {
            Log.i("Tailnet", "Hung up: ${e.message}")
        } finally {
            socket.close()
        }
    }.let {}
}

/** 100.64.0.0/10 and fd7a:115c:a1e0::/48, which are Tailscale's. */
internal fun isTailnet(address: ByteArray): Boolean {
    fun at(i: Int) = address[i].toInt() and 0xff
    return when (address.size) {
        4 -> at(0) == 100 && at(1) in 64..127
        16 -> at(0) == 0xfd && at(1) == 0x7a && at(2) == 0x11 && at(3) == 0x5c && at(4) == 0xa1 && at(5) == 0xe0
        else -> false
    }
}
