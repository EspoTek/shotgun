package com.espotek.shotgun.router

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import com.espotek.shotgun.BuildConfig
import com.espotek.shotgun.CantDo
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.UUID
import java.util.concurrent.TimeUnit

/**
 * The owner's Android Link hub, which is signed in to WhatsApp, Telegram and Google Messages and
 * sends through them without anything being tapped on the phone. [token] is one made for this app on
 * the hub, and only needs to read and send messages.
 */
class AndroidLink(context: Context, private val token: String) {

    private val networks = context.getSystemService(ConnectivityManager::class.java)
    private val http = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        // Its own retry would skip the look at the network that [ask] takes first.
        .retryOnConnectionFailure(false)
        .build()

    /**
     * The chats that can be written in, on every service the token may read. All of them: with only the
     * recent ones, a name could match someone else who was written to later.
     */
    suspend fun chats(): List<Chat> {
        val chats = LinkedHashMap<String, JSONObject>()
        var before = ""
        do {
            val reply = try {
                ask(Request.Builder().url("$HUB/v1/conversations?limit=$PAGE$before"))
            } catch (e: IOException) {
                throw CantDo("I can't reach your messages. Is Tailscale on?", e)
            }
            val page = read(reply).getJSONArray("conversations")
            for (i in 0 until page.length()) page.getJSONObject(i).let { chats[it.getString("id")] = it }
            // One millisecond on, as "before" leaves out other chats of the same moment. Those that repeat are the same id.
            if (page.length() > 0) before = "&before=${page.getJSONObject(page.length() - 1).getLong("last_ts") + 1}"
        } while (page.length() == PAGE)
        return chats.values.filter { chat ->
            val can = chat.getJSONArray("can")
            (0 until can.length()).any { can.getString(it) == "send" }
        }.map { Chat(it.getString("id"), it.getString("name"), Service.of(it.getString("network")), it.getLong("last_ts")) }
    }

    suspend fun send(chat: Chat, text: String) {
        val body = JSONObject().put("conversation_id", chat.id).put("text", text)
            // The hub sends a named message once, however often it is asked, and says each time how that went.
            .put("send_id", UUID.randomUUID().toString())
        val request = Request.Builder().url("$HUB/v1/messages/send").post(body.toString().toRequestBody("application/json".toMediaType()))
        val reply = try {
            untilAnswered(SEND_AGAIN_MS) { ask(request) }
        } catch (e: IOException) {
            // The hub finishes what it has begun, whoever is still there to hear of it.
            throw CantDo("I don't know whether that was sent. Check on your phone.", e)
        }
        read(reply)
    }

    private suspend fun ask(request: Request.Builder): Reply {
        // With Tailscale off, whatever network this is on would get the token, in the open.
        if (networks.getNetworkCapabilities(networks.activeNetwork)?.hasTransport(NetworkCapabilities.TRANSPORT_VPN) != true) throw IOException("There is no VPN")
        return http.fetch(request.header("Authorization", "Bearer $token").build())
    }

    private fun read(reply: Reply): JSONObject {
        if (reply.code == 401 || reply.code == 403) throw CantDo("Android Link refused me. Check its token in Shotgun's settings.")
        if (reply.code != 200) throw CantDo("Android Link couldn't do that. ${JSONObject(reply.body).getString("error")}")
        return JSONObject(reply.body)
    }

    companion object {
        /**
         * Its address on the tailnet, which is what encrypts this: [ask] makes sure there is a VPN. It comes from local.properties, and
         * app/build.gradle.kts allows plain HTTP to it alone.
         */
        private const val HUB = BuildConfig.ANDROID_LINK_HUB

        /** Long enough in all for a tunnel or a change of network: an attempt can take half a minute by itself. */
        private val SEND_AGAIN_MS = listOf(5_000L, 10_000L, 20_000L)

        /** The most the hub lists at once, newest first. */
        private const val PAGE = 500
    }
}
