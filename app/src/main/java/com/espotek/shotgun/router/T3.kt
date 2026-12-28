package com.espotek.shotgun.router

import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okio.ByteString
import okio.ByteString.Companion.encodeUtf8
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Starts threads in T3 Code through a webhook made there for this. Which project, model and
 * permissions a thread gets is part of the webhook, and starting one is all its address can do.
 *
 * Each request is signed with [secret], which T3 has too: the address alone starts nothing.
 */
class T3(private val app: App, private val webhook: String, private val secret: String) {

    suspend fun open(about: String) {
        val address = webhook.toHttpUrlOrNull() ?: throw CantDo("The T3 address in Shotgun's settings isn't a web address.")
        val body = JSONObject().put("text", about).toString().encodeUtf8()
        val http = OkHttpClient.Builder().callTimeout(20, TimeUnit.SECONDS).apply { if (Tailnet.has(address.host)) Tailnet.through(app)(this) }.build()
        val reply = try {
            http.fetch(Request.Builder().url(address).header(SIGNATURE, signature(body, secret)).post(body.toRequestBody("application/json".toMediaType())).build())
        } catch (e: IOException) {
            throw CantDo("I can't reach T3. ${e.message}.", e)
        }
        val outcome = reply.headers["x-t3-hook-outcome"]
        if (reply.code != 202 || outcome != "accepted") throw CantDo("T3 didn't start it: ${outcome?.replace('_', ' ') ?: "error ${reply.code}"}.")
    }
}

/** The webhook in T3 names this header, "sha256=" and hex. */
private const val SIGNATURE = "X-Shotgun-Signature"

/** As GitHub signs its webhooks: HMAC-SHA256 of the very bytes that are sent. */
internal fun signature(body: ByteString, secret: String) = "sha256=" + body.hmacSha256(secret.encodeUtf8()).hex()
