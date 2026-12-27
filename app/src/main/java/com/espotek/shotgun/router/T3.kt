package com.espotek.shotgun.router

import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Starts threads in T3 Code through a webhook made there for this. Which project, model and
 * permissions a thread gets is part of the webhook, and starting one is all its address can do.
 */
class T3(private val app: App, private val webhook: String) {

    suspend fun open(about: String) {
        val address = webhook.toHttpUrlOrNull() ?: throw CantDo("The T3 address in Shotgun's settings isn't a web address.")
        val body = JSONObject().put("text", about).toString().toRequestBody("application/json".toMediaType())
        val http = OkHttpClient.Builder().callTimeout(20, TimeUnit.SECONDS).apply { if (Tailnet.has(address.host)) Tailnet.through(app)(this) }.build()
        val reply = try {
            http.fetch(Request.Builder().url(address).post(body).build())
        } catch (e: IOException) {
            throw CantDo("I can't reach T3. ${e.message}.", e)
        }
        val outcome = reply.headers["x-t3-hook-outcome"]
        if (reply.code != 202 || outcome != "accepted") throw CantDo("T3 didn't start it: ${outcome?.replace('_', ' ') ?: "error ${reply.code}"}.")
    }
}
