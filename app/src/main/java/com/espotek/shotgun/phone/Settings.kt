package com.espotek.shotgun.phone

import android.content.Context
import androidx.core.content.edit
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Live
import com.espotek.shotgun.live.Shortcut
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString

/** What the owner has set. Kept in the app's own private storage, which no backup copies. Any thread. */
class Settings(private val app: App) {
    /** What the car shows for the voice button: see car/CarScreens.kt. */
    enum class CarView { AUTO, FULL, BAR }

    /** All of it at one moment. */
    data class Values(val androidLinkToken: String, val t3Webhook: String, val carView: CarView, val staysOpen: Boolean, val shortcuts: List<Shortcut>) {
        /** Two of them are secrets, and this is what a log or a crash report would print. */
        override fun toString() = "Values(carView=$carView, staysOpen=$staysOpen, shortcuts=$shortcuts)"
    }

    private val kept = app.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private val now = MutableStateFlow(
        Values(
            androidLinkToken = kept.getString(LINK, null).orEmpty(),
            t3Webhook = kept.getString(T3, null).orEmpty(),
            carView = kept.getString(VIEW, null)?.let(CarView::valueOf) ?: CarView.AUTO,
            staysOpen = kept.getBoolean(STAYS, false),
            shortcuts = kept.getString(SHORTCUTS, null)?.let { Live.json.decodeFromString(it) } ?: firstShortcuts,
        ),
    )

    /** For whoever has to know when something changes. */
    val values = now.asStateFlow()

    /** A token of the Android Link hub's, to send messages with; "" until entered. A secret. */
    var androidLinkToken: String
        get() = now.value.androidLinkToken
        set(value) = change { it.copy(androidLinkToken = value) }

    /** The address of a T3 Code webhook that starts a thread; "" until entered. A secret: whoever has it can start one. */
    var t3Webhook: String
        get() = now.value.t3Webhook
        set(value) = change { it.copy(t3Webhook = value) }

    var carView: CarView
        get() = now.value.carView
        set(value) = change { it.copy(carView = value) }

    /** After a voice command from another screen, whether the car stays on this app instead of going back. */
    var staysOpen: Boolean
        get() = now.value.staysOpen
        set(value) = change { it.copy(staysOpen = value) }

    /** The owner's buttons, at most [MOST_SHORTCUTS], in the order a theme shows them. */
    var shortcuts: List<Shortcut>
        get() = now.value.shortcuts
        set(value) {
            if (value.size > MOST_SHORTCUTS) throw CantDo("There is room for $MOST_SHORTCUTS buttons.")
            if (value.any { it.label.isBlank() || it.say.isBlank() }) throw CantDo("A button needs a name, and something to say.")
            require(value.distinctBy { it.id }.size == value.size) { "Two shortcuts share an id: ${value.map { it.id }}" }
            change { it.copy(shortcuts = value) }
        }

    /** Puts the shortcuts in [com.espotek.shotgun.live.Live], and keeps them there as they change. */
    fun start() {
        app.scope.launch {
            values.map { it.shortcuts }.distinctUntilChanged().collect { shortcuts -> app.live.change { it.copy(shortcuts = shortcuts) } }
        }
    }

    @Synchronized
    private fun change(to: (Values) -> Values) {
        val new = to(now.value)
        kept.edit {
            putString(LINK, new.androidLinkToken)
            putString(T3, new.t3Webhook)
            putString(VIEW, new.carView.name)
            putBoolean(STAYS, new.staysOpen)
            putString(SHORTCUTS, Live.json.encodeToString(new.shortcuts))
        }
        now.value = new
    }

    companion object {
        const val MOST_SHORTCUTS = 12

        private const val LINK = "androidLinkToken"
        private const val T3 = "t3Webhook"
        private const val VIEW = "carView"
        private const val STAYS = "staysOpen"
        private const val SHORTCUTS = "shortcuts"

        private val firstShortcuts = listOf(
            Shortcut("music", "music", "Music", "play"),
            Shortcut("message", "message", "Message", "send a message"),
            Shortcut("navigate", "navigate", "Directions", "navigate"),
            Shortcut("bible", "bible", "Bible", "play a Bible verse"),
            Shortcut("note", "note", "Note", "take a note"),
            Shortcut("gemini", "gemini", "Gemini", "Gemini"),
        )
    }
}
