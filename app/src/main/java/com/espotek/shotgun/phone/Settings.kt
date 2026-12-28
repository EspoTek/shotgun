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
import okio.ByteString.Companion.toByteString
import java.security.SecureRandom

/** What the owner has set. Kept in the app's own private storage, which no backup copies. Any thread. */
class Settings(private val app: App) {
    /** All of it at one moment. */
    data class Values(val androidLinkToken: String, val t3Webhook: String, val t3Secret: String, val shortcuts: List<Shortcut>) {
        /** Three of them are secrets, and this is what a log or a crash report would print. */
        override fun toString() = "Values(shortcuts=$shortcuts)"
    }

    private val kept = app.getSharedPreferences("settings", Context.MODE_PRIVATE)
    private val now = MutableStateFlow(
        Values(
            androidLinkToken = kept.getString(LINK, null).orEmpty(),
            t3Webhook = kept.getString(T3, null).orEmpty(),
            t3Secret = kept.getString(T3_SECRET, null) ?: ByteArray(32).also(SecureRandom()::nextBytes).toByteString().hex(),
            shortcuts = kept.getString(SHORTCUTS, null)?.let { Live.json.decodeFromString(it) } ?: firstShortcuts,
        ),
    )

    // The secret may have been made just now.
    init { if (!kept.contains(T3_SECRET)) change { it } }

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

    /** What the requests to [t3Webhook] are signed with. Made here, once, and copied into T3 by the owner. A secret. */
    val t3Secret: String get() = now.value.t3Secret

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
            // All there is, so that nothing stays behind of what there no longer is.
            clear()
            putString(LINK, new.androidLinkToken)
            putString(T3, new.t3Webhook)
            putString(T3_SECRET, new.t3Secret)
            putString(SHORTCUTS, Live.json.encodeToString(new.shortcuts))
        }
        now.value = new
    }

    companion object {
        const val MOST_SHORTCUTS = 12

        private const val LINK = "androidLinkToken"
        private const val T3 = "t3Webhook"
        private const val T3_SECRET = "t3Secret"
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
