package com.espotek.shotgun.live

import android.app.Notification
import android.app.NotificationManager
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat.MessagingStyle
import com.espotek.shotgun.App
import com.espotek.shotgun.router.PhoneAccess
import com.espotek.shotgun.voice.Cue
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/** How long one stays up; less when the next is waiting. */
private const val SHOWN_MS = 12_000L
private const val SHOWN_AT_LEAST_MS = 5_000L

/** Whatever is longer than this isn't for reading at the wheel. */
private const val MOST = 220

/** They post something like messages that isn't from anybody. */
private val notPeople = setOf("android", "com.android.vending", "com.android.providers.downloads", "com.google.android.apps.maps")

/**
 * New messages, for the car's screen: writes [State.message]. From any app that posts its messages as Android means them to be,
 * which is what Android Auto goes by too. Only those the phone itself would sound for: not from a chat that is muted, nor while it
 * is told not to disturb. Main thread only.
 */
class Messages(private val app: App) {
    /** The last line of each conversation that was seen. Apps post all of it again whenever anything changes in it. */
    private val seen = object : LinkedHashMap<String, Line>() {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Line>) = size > 256
    }

    /** By conversation, in the order they came: of one that says a lot at once, the last is shown. */
    private val waiting = LinkedHashMap<String, Message>()
    private val knock = Channel<Unit>(Channel.CONFLATED)
    private var shown: String? = null

    fun start() {
        app.scope.launch {
            PhoneAccess.changes.collect { change ->
                when (change) {
                    is PhoneAccess.Change.Posted -> posted(change.notification)
                    is PhoneAccess.Change.Removed -> removed(change.notification.key)
                }
            }
        }
        app.scope.launch { for (unused in knock) while (waiting.isNotEmpty()) showNext() }
    }

    /** The driver tapped it. */
    fun dismiss() = app.live.change { it.copy(message = null) }

    private fun posted(from: StatusBarNotification) {
        if (from.packageName == app.packageName || from.packageName in notPeople) return
        val conversation = read(from.notification) ?: return
        val last = conversation.last
        if (seen.put(from.key, last) == last || last.isMine) return
        if (!app.carFront.isThere || !sounds(from.key)) return
        waiting.remove(from.key)
        val (name, icon) = app.sources.nameAndIcon(from.packageName)
        waiting[from.key] = Message(name, icon, conversation.from, last.text.shortened(MOST))
        knock.trySend(Unit)
    }

    /** Read on the phone, or answered. */
    private fun removed(key: String) {
        waiting.remove(key)
        if (key == shown) dismiss()
    }

    private suspend fun showNext() {
        // Not over what the driver is saying or has to answer, nor over an alarm.
        app.live.state.first(::isFree)
        val (key, message) = waiting.entries.firstOrNull() ?: return
        waiting.remove(key)
        shown = key
        app.live.change { it.copy(message = message) }
        app.cues.play(Cue.MESSAGE, withMusic = false)
        fun isOver(state: State) = state.message != message || !isFree(state)
        if (withTimeoutOrNull(SHOWN_AT_LEAST_MS) { app.live.state.first(::isOver) } == null && waiting.isEmpty()) {
            withTimeoutOrNull(SHOWN_MS - SHOWN_AT_LEAST_MS) { app.live.state.first(::isOver) }
        }
        dismiss()
        shown = null
    }

    private fun isFree(state: State) = state.voice.phase == Phase.IDLE && state.alarm == null

    private fun sounds(key: String): Boolean {
        val ranking = NotificationListenerService.Ranking()
        val all = PhoneAccess.connected.value?.currentRanking ?: return false
        return all.getRanking(key, ranking) && ranking.matchesInterruptionFilter() && ranking.importance >= NotificationManager.IMPORTANCE_DEFAULT
    }
}

internal data class Line(val sender: String, val text: String, val at: Long, val isMine: Boolean)

/** [from] is who wrote [last], and where when that is a group. */
internal class Conversation(val from: String, val last: Line)

/** Null for what isn't a conversation, or has no words in it. */
internal fun read(notification: Notification): Conversation? {
    // It only says how many there are.
    if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return null
    val style = MessagingStyle.extractMessagingStyleFromNotification(notification) ?: return null
    val last = style.messages.lastOrNull { !it.text.isNullOrBlank() } ?: return null
    // The owner is meant to have no name in it, and some apps give them one all the same.
    val person = last.person
    val isMine = person == null || (person.key != null && person.key == style.user.key) || (person.key == null && person.name?.toString() == style.user.name?.toString())
    val sender = person?.name?.toString().orEmpty()
    return Conversation(whoAndWhere(sender, style.conversationTitle?.toString().orEmpty()), Line(sender, last.text.toString().trim(), last.timestamp, isMine))
}

/** "Mum", or "Mum in Family". A chat with one person can have their name as its title too. */
internal fun whoAndWhere(sender: String, title: String) = when {
    sender.isEmpty() -> title
    title.isEmpty() || title == sender -> sender
    else -> "$sender in $title"
}

/** Cut between words. */
internal fun String.shortened(most: Int): String = if (length <= most) this else take(most).substringBeforeLast(' ').trimEnd() + "…"
