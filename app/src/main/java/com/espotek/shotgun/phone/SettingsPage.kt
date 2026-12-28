package com.espotek.shotgun.phone

import android.net.Uri
import android.webkit.WebView
import androidx.lifecycle.lifecycleScope
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import com.espotek.shotgun.App
import com.espotek.shotgun.BuildConfig
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.app
import com.espotek.shotgun.live.Live
import com.espotek.shotgun.live.Shortcut
import com.espotek.shotgun.router.AndroidLink
import com.espotek.shotgun.themes.Manifest
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import net.prototux.aare.cert.CarCertificate
import net.prototux.aare.service.ProjectionService
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import java.text.DateFormat

/** "" to forget it. What is copied can bring along what can't be seen, and no request can carry that. */
internal fun token(typed: String) = typed.trim().also {
    if (it.any { letter -> letter !in '!'..'~' }) throw CantDo("That isn't a whole token: it has a character in it that no token has. Copy it again.")
}

/**
 * The app's end of assets/settings/settings.js. JSON text both ways, over a listener that only the settings' own page is given.
 *
 * To the page: `{"now":{…}}` with all there is to set, each time any of it changes, and see [reply] and [tell]. From it: `{"hello":1}`,
 * then `{"id":7,"do":"use","arg":"tui"}`. Secrets come in this way and never go back out: one that is copied goes from the app to the clipboard. Main thread only.
 */
class SettingsPage(private val activity: SettingsActivity, private val web: WebView) {
    @Serializable
    private class Now(
        val themes: List<Shown>,
        val theme: String,
        val shortcuts: List<Shortcut>,
        val mostShortcuts: Int,
        val permits: Allowed,
        val car: OfCar,
        val hasLinkToken: Boolean,
        val hasT3Webhook: Boolean,
        val version: String,
    )

    @Serializable
    private class Shown(val manifest: Manifest, val builtIn: Boolean, val knobs: JsonObject)

    /** [name] of the one that is connected, [trouble] the last time one didn't, [until] the day its certificate runs out, [rival] what else would take the car. Null for none. [inVpn]: a VPN keeps this app off its Wi-Fi. */
    @Serializable
    private class OfCar(val name: String?, val trouble: String?, val until: String?, val rival: String?, val inVpn: Boolean)

    @Serializable
    private class Allowed(
        val nearby: Boolean,
        val car: Boolean,
        val microphone: Boolean,
        val calls: Boolean,
        val notifications: Boolean,
        val notificationAccess: Boolean,
        val overApps: Boolean,
        val shizuku: Permits.ShizukuIs,
    )

    private val app: App = activity.app
    private val permits = Permits(app)
    private var page: JavaScriptReplyProxy? = null
    private var sending: Job? = null

    /** Said before the page was there to hear it. */
    private val early = mutableListOf<JsonObject>()

    /** Goes up when something that no flow tells of may have changed. */
    private val looked = MutableStateFlow(0)

    init {
        WebViewCompat.addWebMessageListener(web, "settingsBridge", setOf(SettingsServer.ORIGIN)) { _, message, _, isMainFrame, proxy ->
            if (isMainFrame) heard(Live.json.parseToJsonElement(message.data!!).jsonObject, proxy)
        }
    }

    /** The owner may have been in Android's settings. */
    fun look() = looked.update { it + 1 }

    /**
     * Something the page didn't ask for: `window` (its insets and text size), `open` (a part to go to), `offer` (a theme's file from
     * another app), `added` (a theme's id), `failed` (why not), `back` (close what is open on top).
     */
    fun tell(what: String, value: JsonElement) = send(JsonObject(mapOf(what to value)))

    fun close() {
        sending?.cancel()
        page = null
        WebViewCompat.removeWebMessageListener(web, "settingsBridge")
    }

    private fun send(message: JsonObject) {
        page?.postMessage(message.toString()) ?: early.add(message)
    }

    private fun heard(message: JsonObject, proxy: JavaScriptReplyProxy) {
        if ("hello" in message) {
            page = proxy
            early.toList().also { early.clear() }.forEach(::send)
            sending?.cancel()
            sending = activity.lifecycleScope.launch {
                combine(app.themes.installed, app.live.state.map { it.theme }.distinctUntilChanged(), app.settings.values, looked, ProjectionService.state) { _, _, _, _, _ -> now() }
                    .distinctUntilChanged().collect { tell("now", it) }
            }
            return
        }
        val id = message.getValue("id").jsonPrimitive.int
        // Not the activity's scope: what was asked for is finished even if the owner has already left.
        app.scope.launch {
            try {
                reply(id, perform(message.getValue("do").jsonPrimitive.content, message.getValue("arg")), null)
            } catch (e: CantDo) {
                reply(id, JsonNull, e.message)
            }
        }
    }

    /** Settles the promise that [id] was asked with. Not kept for later: a page that is gone isn't waiting. */
    private fun reply(id: Int, value: JsonElement, error: String?) {
        page?.postMessage(JsonObject(mapOf("reply" to JsonPrimitive(id), "value" to value, "error" to JsonPrimitive(error))).toString())
    }

    private fun now(): JsonElement = Live.json.encodeToJsonElement(
        Now(
            themes = app.themes.installed.value.map { Shown(it.manifest, it.builtIn, app.themes.knobs(it.id)) },
            theme = app.themes.current.value.id,
            shortcuts = app.settings.shortcuts,
            mostShortcuts = Settings.MOST_SHORTCUTS,
            permits = Allowed(permits.nearby, permits.isCarKnown, permits.microphone, permits.calls, permits.notifications, permits.notificationAccess, permits.overApps, permits.shizuku),
            car = ProjectionService.state.value.let { car ->
                OfCar(
                    car.car, car.trouble, CarCertificate.goodUntil(app)?.let { DateFormat.getDateInstance(DateFormat.LONG).format(it) },
                    permits.rival?.let { app.packageManager.getApplicationLabel(app.packageManager.getApplicationInfo(it, 0)).toString() },
                    permits.isInVpn,
                )
            },
            hasLinkToken = app.settings.androidLinkToken.isNotEmpty(),
            hasT3Webhook = app.settings.t3Webhook.isNotEmpty(),
            version = BuildConfig.VERSION_NAME,
        ),
    )

    private suspend fun perform(name: String, arg: JsonElement): JsonElement {
        fun text() = arg.jsonPrimitive.content
        fun part(key: String) = arg.jsonObject.getValue(key).jsonPrimitive.content
        when (name) {
            "use" -> app.themes.use(text())
            "knob" -> app.themes.setKnob(part("theme"), part("knob"), arg.jsonObject.getValue("value"))
            "resetKnobs" -> app.themes.resetKnobs(text())
            "pickPicture" -> activity.pickPicture(part("theme"), part("knob"))
            "clearPicture" -> app.themes.clearPicture(part("theme"), part("knob"))
            "pickTheme" -> activity.pickTheme()
            "takeOffer" -> return JsonPrimitive(app.themes.addFrom(activity.offered!!).id)
            "fetchTheme" -> return JsonPrimitive(app.themes.addFrom(text()).id)
            "copyTheme" -> return JsonPrimitive(app.themes.copy(part("theme"), part("name")).id)
            "shareTheme" -> activity.share(app.themes.installed.value.first { it.id == text() })
            "removeTheme" -> app.themes.remove(text())
            "shortcuts" -> app.settings.shortcuts = Live.json.decodeFromJsonElement(arg)
            "allow" -> activity.allow(text())
            "linkToken" -> app.settings.androidLinkToken = token(text())
            "t3Webhook" -> app.settings.t3Webhook = webhook(text().trim())
            "copyT3Secret" -> activity.copySecret("Shotgun's signing secret", app.settings.t3Secret)
            "tryLinkToken" -> return JsonPrimitive(AndroidLink(app, app.settings.androidLinkToken).chats().size)
            "sheet" -> activity.catchBack(arg.jsonPrimitive.boolean)
            else -> error("The settings page asked for \"$name\", which there is none of.")
        }
        look()
        return JsonNull
    }

    /** "" to forget it. */
    private fun webhook(address: String) = address.also {
        if (it.isNotEmpty() && it.toHttpUrlOrNull()?.isHttps != true) throw CantDo("That isn't a web address. It has to start with “https://”.")
    }

    /** Adds the theme at [file], which the owner picked, and tells the page how that went. */
    fun add(file: Uri) = attempt { tell("added", JsonPrimitive(app.themes.addFrom(file).id)) }

    fun setPicture(theme: String, knob: String, picture: Uri) = attempt { app.themes.setPicture(theme, knob, picture); look() }

    private fun attempt(what: suspend () -> Unit) {
        app.scope.launch {
            try {
                what()
            } catch (e: CantDo) {
                tell("failed", JsonPrimitive(e.message))
            }
        }
    }
}
