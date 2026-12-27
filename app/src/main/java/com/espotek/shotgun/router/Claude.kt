package com.espotek.shotgun.router

import com.espotek.shotgun.App
import com.espotek.shotgun.BuildConfig
import com.espotek.shotgun.CantDo
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/** The owner's own Claude, by way of helper/helper.py on a computer of theirs: it answers, and never does anything itself. */
class Claude(private val app: App) {

    sealed interface Reply {
        data class Says(val text: String) : Reply

        /** The command that was meant, in words that [Command.parse] knows. */
        data class Means(val command: String) : Reply
    }

    suspend fun ask(said: String, isQuestion: Boolean): Reply {
        // A search of the web takes it nine seconds or so.
        val http = OkHttpClient.Builder().callTimeout(45, TimeUnit.SECONDS).readTimeout(45, TimeUnit.SECONDS).run(Tailnet.through(app)).build()
        val body = JSONObject().put("said", said).put("question", isQuestion).toString().toRequestBody("application/json".toMediaType())
        val reply = try {
            http.fetch(Request.Builder().url("${BuildConfig.HELPER}/ask").post(body).build())
        } catch (e: IOException) {
            throw CantDo(if (isQuestion) "I can't reach Claude. ${e.message}." else "I didn't understand that, and I can't reach Claude.", e)
        }
        val answer = JSONObject(reply.body)
        if (reply.code != 200) throw CantDo("Claude couldn't answer: ${answer.getString("error")}.")
        return if (answer.has("do")) Reply.Means(answer.getString("do")) else Reply.Says(answer.getString("say"))
    }
}
