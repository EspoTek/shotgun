package com.espotek.shotgun.router

import android.util.Log
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import okhttp3.Call
import okhttp3.Callback
import okhttp3.Headers
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import java.io.IOException
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

internal class Reply(val code: Int, val headers: Headers, val body: String)

/** Sends [request] and reads all that comes back. Cancelled, it lets go at once: the driver may already be asking for something else. */
internal suspend fun OkHttpClient.fetch(request: Request): Reply = suspendCancellableCoroutine { waiting ->
    val call = newCall(request)
    waiting.invokeOnCancellation { call.cancel() }
    call.enqueue(object : Callback {
        override fun onFailure(call: Call, e: IOException) = waiting.resumeWithException(e)

        override fun onResponse(call: Call, response: Response) {
            val reply = try {
                response.use { Reply(it.code, it.headers, it.body!!.string()) }
            } catch (e: IOException) {
                return waiting.resumeWithException(e)
            }
            waiting.resume(reply)
        }
    })
}

/** Does [asking], and again after each of [waits] for as long as no answer comes. Only for what does no harm when it is done twice. */
internal suspend fun <T> untilAnswered(waits: List<Long>, asking: suspend () -> T): T {
    for (wait in waits) {
        try {
            return asking()
        } catch (e: IOException) {
            Log.w("Http", "No answer, asking again in $wait ms", e)
        }
        delay(wait)
    }
    return asking()
}
