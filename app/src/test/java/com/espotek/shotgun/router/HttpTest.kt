package com.espotek.shotgun.router

import kotlinx.coroutines.runBlocking
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test
import java.io.IOException
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

class HttpTest {

    /** Takes one request for each of [answers] and gives that; for null it hangs up instead. */
    private class Hub(vararg answers: String?) : AutoCloseable {
        private val door = ServerSocket(0, 50, InetAddress.getLoopbackAddress())
        val got = ArrayList<String>()
        val url = "http://${door.inetAddress.hostAddress}:${door.localPort}/send"
        private val serving = thread(isDaemon = true) {
            for (answer in answers) door.accept().use { caller ->
                got += body(caller)
                if (answer != null) caller.getOutputStream().write("HTTP/1.1 200 OK\r\nContent-Length: ${answer.length}\r\nConnection: close\r\n\r\n$answer".toByteArray())
            }
        }

        private fun body(caller: Socket): String {
            val from = caller.getInputStream().bufferedReader()
            var length = 0
            while (true) {
                val line = from.readLine()
                if (line.isEmpty()) break
                if (line.startsWith("Content-Length:")) length = line.substringAfter(':').trim().toInt()
            }
            return String(CharArray(length) { from.read().toChar() })
        }

        override fun close() {
            serving.join(5_000)
            door.close()
        }
    }

    private val http = OkHttpClient.Builder().retryOnConnectionFailure(false).build()

    private fun send(to: Hub, waits: List<Long>) = runBlocking {
        val request = Request.Builder().url(to.url).post("send_id 7".toRequestBody()).build()
        untilAnswered(waits) { http.fetch(request) }.body
    }

    @Test
    fun whatGotNoAnswerIsSentAgainAsItWas() {
        val hub = Hub(null, null, "sent")
        assertEquals("sent", hub.use { send(it, listOf(1, 1, 1)) })
        assertEquals(List(3) { "send_id 7" }, hub.got)
    }

    @Test
    fun butNotForEver() {
        val hub = Hub(null, null)
        assertThrows(IOException::class.java) { hub.use { send(it, listOf(1)) } }
        assertEquals(2, hub.got.size)
    }
}
