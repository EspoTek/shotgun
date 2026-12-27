package com.espotek.shotgun.router

import com.espotek.shotgun.App
import com.espotek.shotgun.BuildConfig
import com.espotek.shotgun.CantDo
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/** helper/helper.py, on a computer of the owner's: Claude, who answers, and Astra, who writes down what is said. Neither does anything itself. */
class Helper(private val app: App) {

    sealed interface Reply {
        data class Says(val text: String) : Reply

        /** The command that was meant, in words that [Command.parse] knows. */
        data class Means(val command: String) : Reply
    }

    suspend fun ask(said: String, isQuestion: Boolean): Reply {
        val body = JSONObject().put("said", said).put("question", isQuestion).toString().toRequestBody("application/json".toMediaType())
        val answer = try {
            // A search of the web takes it nine seconds or so.
            post("ask", body, 45)
        } catch (e: IOException) {
            throw CantDo(if (isQuestion) "I can't reach Claude. ${e.message}." else "I didn't understand that, and I can't reach Claude.", e)
        }
        return if (answer.has("do")) Reply.Means(answer.getString("do")) else Reply.Says(answer.getString("say"))
    }

    /** What is said in [recording], a .wav. Throws [IOException] when there is no answer. */
    suspend fun hear(recording: ByteArray): String = post("hear", recording.toRequestBody("audio/wav".toMediaType()), 100).getString("heard")

    private suspend fun post(what: String, body: RequestBody, seconds: Long): JSONObject {
        val http = OkHttpClient.Builder().callTimeout(seconds, TimeUnit.SECONDS).readTimeout(seconds, TimeUnit.SECONDS).run(Tailnet.through(app)).build()
        val reply = http.fetch(Request.Builder().url("${BuildConfig.HELPER}/$what").post(body).build())
        if (reply.code != 200) throw IOException("The helper says ${reply.code}")
        return JSONObject(reply.body)
    }
}
