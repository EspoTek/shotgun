package com.espotek.shotgun.live

import android.app.Activity
import android.app.Application
import android.app.Notification
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSession
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.BatteryManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import android.text.format.DateFormat
import androidx.core.content.ContextCompat
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.router.PhoneAccess
import com.espotek.shotgun.notify.ShizukuReminder
import com.espotek.shotgun.phone.Permits
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.mapNotNull
import kotlinx.coroutines.flow.onStart
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import net.prototux.aare.cert.CarCertificate
import rikka.shizuku.Shizuku

/** The map apps whose directions are shown, and what they are called: Google Maps calls itself only "Maps". */
private val mapApps = mapOf("com.google.android.apps.maps" to "Google Maps", "com.waze" to "Waze")

/** How long a page may count on by itself while something loads, or plays faster or slower than normal: it can't know. */
private const val RESYNC_MS = 2_000L

/** NewPipe tries a refused video six times, two seconds apart, before it gives up. */
private const val RESUME_MS = 30_000L

/** Notifications can change many times a second (a download), and reading them all is slow. */
private const val NOTICES_MS = 250L

/** Shizuku takes a moment to find this app after it starts. Until then nobody knows whether it is on. */
private const val SHIZUKU_MS = 5_000L

/**
 * Keeps [Live] up to date with the phone: what plays, directions, a ringing alarm, the battery, what is missing.
 *
 * The first three need notification access. While there is none, or Android hasn't connected [PhoneAccess] yet, they are null.
 */
class Sources(private val app: App) {
    private val permits = Permits(app)
    private val main = Handler(Looper.getMainLooper())

    /** What [State.media] shows, for [media]. */
    @Volatile private var shown: MediaController? = null

    /** The last one that was playing: it stays up when it is paused, whatever else is open. */
    @Volatile private var lastPlayed: MediaSession.Token? = null

    /** Main thread only. */
    private var knowsShizuku = false

    fun start() {
        ShizukuReminder(app).watch()
        app.scope.launch {
            PhoneAccess.connected.collectLatest { service ->
                warn()
                if (service != null) coroutineScope {
                    launch(Dispatchers.Default) { followMedia() }
                    launch(Dispatchers.Default) { followNotifications(service) }
                }
            }
        }
        onBroadcast(Intent.ACTION_BATTERY_CHANGED) { battery ->
            val level = battery.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) * 100 / battery.getIntExtra(BatteryManager.EXTRA_SCALE, 0)
            val status = battery.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
            val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
            app.live.change { it.copy(phone = it.phone.copy(battery = level, charging = charging)) }
        }
        readClock()
        // Android sends the first one for a change of 12 or 24 hours too.
        onBroadcast(Intent.ACTION_TIME_CHANGED, Intent.ACTION_LOCALE_CHANGED) { readClock() }
        watchPermits()
    }

    /** `toggle`, `play`, `pause`, `next` or `previous`, for what [State.media] shows. Any thread. */
    fun media(what: String) {
        if (PhoneAccess.connected.value == null) throw CantDo("I can't control what's playing. Allow notification access in Shotgun's settings, on your phone.")
        val controller = shown ?: throw CantDo("Nothing is playing.")
        val state = controller.playbackState
        val controls = controller.transportControls
        fun can(action: Long) = state == null || state.actions and action != 0L
        when (what) {
            "toggle" -> if (state?.isActive == true) controls.pause() else controls.play()
            "play" -> controls.play()
            "pause" -> controls.pause()
            "next" -> if (can(PlaybackState.ACTION_SKIP_TO_NEXT)) controls.skipToNext() else throw CantDo("There is nothing to skip to.")
            "previous" -> if (can(PlaybackState.ACTION_SKIP_TO_PREVIOUS)) controls.skipToPrevious() else throw CantDo("There is nothing to go back to.")
            else -> throw CantDo("Media can be told toggle, next or previous, but not \"$what\".")
        }
    }

    /** Goes on with what [State.media] shows, and returns its title once it plays. Null when nothing is shown. */
    suspend fun resumeOrNull(): String? {
        if (shown == null) return null
        media("play")
        val playing = withTimeoutOrNull(RESUME_MS) { app.live.state.mapNotNull { it.media }.first { it.playing } }
        return playing?.title ?: throw CantDo("It didn't start to play.")
    }

    // --- what plays

    @OptIn(ExperimentalCoroutinesApi::class)
    private suspend fun followMedia() = try {
        sessions().flatMapLatest(::eachChange).collectLatest { controllers ->
            do {
                val playing = pick(controllers)
                val media = playing?.let(::media)
                shown = playing?.controller
                app.live.change { it.copy(media = media) }
                // A page counts on from where it was, at normal speed. With none on a screen nobody needs to know.
                val drifts = playing?.state?.let { it.isActive && !(it.state == PlaybackState.STATE_PLAYING && it.playbackSpeed == 1f) } == true
                if (drifts) {
                    delay(RESYNC_MS)
                    app.live.watching.first { it > 0 }
                }
            } while (drifts)
        }
    } finally {
        shown = null
        app.live.change { it.copy(media = null) }
    }

    /** Every session there is, the one Android would send a headset's button to first. */
    private fun sessions() = callbackFlow {
        val manager = app.getSystemService(MediaSessionManager::class.java)
        val listener = MediaSessionManager.OnActiveSessionsChangedListener { trySend(it.orEmpty()) }
        manager.addOnActiveSessionsChangedListener(listener, permits.listener, main)
        trySend(manager.getActiveSessions(permits.listener))
        awaitClose { manager.removeOnActiveSessionsChangedListener(listener) }
    }.conflate()

    /** The same ones again, each time any of them changes. */
    private fun eachChange(controllers: List<MediaController>) = callbackFlow {
        val callbacks = controllers.map {
            object : MediaController.Callback() {
                override fun onPlaybackStateChanged(state: PlaybackState?) { trySend(controllers) }
                override fun onMetadataChanged(metadata: MediaMetadata?) { trySend(controllers) }
            }
        }
        controllers.zip(callbacks) { controller, callback -> controller.registerCallback(callback, main) }
        trySend(controllers)
        awaitClose { controllers.zip(callbacks) { controller, callback -> controller.unregisterCallback(callback) } }
    }.conflate()

    /** One session, as it was when it was looked at. */
    private class Playing(val controller: MediaController, val title: String, val metadata: MediaMetadata, val state: PlaybackState?)

    private fun pick(controllers: List<MediaController>): Playing? {
        val all = controllers.filter { it.packageName != app.packageName }.mapNotNull {
            // Many apps keep an empty one open.
            val metadata = it.metadata ?: return@mapNotNull null
            val title = metadata.line(MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE) ?: return@mapNotNull null
            Playing(it, title, metadata, it.playbackState)
        }
        val now = all.firstOrNull { it.state?.isActive == true }
        if (now != null) lastPlayed = now.controller.sessionToken
        return now ?: all.firstOrNull { it.controller.sessionToken == lastPlayed } ?: all.firstOrNull()
    }

    private fun media(playing: Playing): Media {
        val (metadata, state) = playing.metadata to playing.state
        val position = state?.position?.takeIf { it >= 0 }
        // The state says where it was when the app last spoke, which can be a whole song ago.
        val counts = state?.state == PlaybackState.STATE_PLAYING && state.lastPositionUpdateTime > 0
        val since = if (counts) (SystemClock.elapsedRealtime() - state.lastPositionUpdateTime) * state.playbackSpeed else 0f
        val (name, icon) = nameAndIcon(playing.controller.packageName)
        return Media(
            app = name.orEmpty(),
            appIcon = icon,
            title = playing.title,
            artist = metadata.line(MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE)
                .orEmpty(),
            art = metadata.cover()?.let { "/_art/${Covers.add(it)}.png" },
            playing = state?.isActive == true,
            position = (position ?: 0) + since.toLong(),
            // Without a position there is nothing to measure it against. Live radio says 0 or less.
            duration = metadata.getLong(MediaMetadata.METADATA_KEY_DURATION).takeIf { it > 0 && position != null },
            at = System.currentTimeMillis(),
        )
    }

    private fun MediaMetadata.line(vararg keys: String): String? = keys.firstNotNullOfOrNull { getText(it)?.toString()?.trim()?.ifEmpty { null } }

    private fun MediaMetadata.cover(): Bitmap? =
        getBitmap(MediaMetadata.METADATA_KEY_ART) ?: getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON)

    /** Both null for an app Android hides from this one: see `queries` in the manifest. */
    internal fun nameAndIcon(packageName: String): Pair<String?, String?> = try {
        val about = app.packageManager.getApplicationInfo(packageName, 0)
        app.packageManager.getApplicationLabel(about).toString() to "/_app/$packageName.png"
    } catch (_: PackageManager.NameNotFoundException) {
        null to null
    }

    // --- directions, and an alarm

    private suspend fun followNotifications(service: NotificationListenerService) = try {
        val changes = PhoneAccess.changes.map { it.notification }
            .filter { concerns(it.packageName, it.notification.category, isAlarmShown = app.live.state.value.alarm != null) }
        changes.map { }.onStart { emit(Unit) }.conflate().collect {
            val now = notificationsOf(service)
            val (nav, alarm) = now.firstNotNullOfOrNull(::directions) to now.firstNotNullOfOrNull(::ringing)
            app.live.change { it.copy(nav = nav, alarm = alarm) }
            delay(NOTICES_MS)
        }
    } finally {
        app.live.change { it.copy(nav = null, alarm = null) }
    }

    /** By app. Empty when the owner has just taken the access away: Android disconnects [service] a moment later. */
    private fun notificationsOf(service: NotificationListenerService): List<Pair<String, Notification>> = try {
        service.activeNotifications.orEmpty().map { it.packageName to it.notification }
    } catch (_: SecurityException) {
        emptyList()
    }

    private fun directions(from: Pair<String, Notification>): Nav? {
        val (packageName, notification) = from
        val name = mapApps[packageName] ?: return null
        if (!isRoute(notification.category, notification.flags)) return null
        val (title, text) = notification.line(Notification.EXTRA_TITLE) to notification.line(Notification.EXTRA_TEXT)
        return Nav(name, "/_app/$packageName.png", title ?: text ?: "Directions are on", if (title == null) "" else text.orEmpty())
    }

    private fun ringing(from: Pair<String, Notification>): Alarm? =
        from.second.takeIf(PhoneAccess::isRinging)?.let { Alarm(it.line(Notification.EXTRA_TITLE) ?: "Alarm") }

    private fun Notification.line(key: String): String? = extras.getCharSequence(key)?.toString()?.trim()?.ifEmpty { null }

    // --- the phone itself

    private fun onBroadcast(vararg actions: String, heard: (Intent) -> Unit) {
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) = heard(intent)
        }
        ContextCompat.registerReceiver(app, receiver, IntentFilter().apply { actions.forEach(::addAction) }, ContextCompat.RECEIVER_NOT_EXPORTED)
    }

    private fun readClock() {
        val clock24 = DateFormat.is24HourFormat(app)
        app.live.change { it.copy(phone = it.phone.copy(clock24 = clock24)) }
    }

    /**
     * Android doesn't say when something is allowed, so look again whenever it may have been: this app comes back on the
     * phone's screen, or a command begins. When something is taken away it ends the app, or says so itself.
     */
    private fun watchPermits() {
        app.registerActivityLifecycleCallbacks(object : EmptyCallbacks() {
            override fun onActivityResumed(activity: Activity) = warn()
        })
        app.scope.launch { app.live.state.map { it.voice.phase }.distinctUntilChanged().collect { warn() } }
        app.scope.launch {
            delay(SHIZUKU_MS)
            knowsShizuku = true
            warn()
        }
        Shizuku.addBinderReceivedListener { app.scope.launch { warn() } }
        Shizuku.addBinderDeadListener { app.scope.launch { warn() } }
    }

    private fun warn() {
        val warnings = buildList {
            if (!permits.microphone) add("I can't hear you. Allow the microphone in Shotgun's settings, on your phone.")
            if (!permits.overApps) add("I may not hear you while your phone is locked. Let Shotgun display over other apps in its settings, on your phone.")
            if (knowsShizuku && permits.missesShizuku) add("Shizuku is off, so there is no sound, no map and no messages in the car.")
            if (CarCertificate.isWanting(app)) add("The car's certificate is about to run out. Open Shotgun on your phone with internet.")
            if (!permits.notificationAccess) add("I can't see what's playing or ringing. Allow notification access in Shotgun's settings, on your phone.")
        }
        app.live.change { it.copy(warnings = warnings) }
    }
}

/** Whether a change to such a notification can change what is shown. While an alarm is, anything can: it may no longer say that it is one. */
internal fun concerns(packageName: String, category: String?, isAlarmShown: Boolean) =
    isAlarmShown || packageName in mapApps || category == Notification.CATEGORY_ALARM

/**
 * Whether a map app's notification is of a route that is being driven: a service of the app stands behind it then. Google Maps that is
 * closed on the way can leave one behind that nobody takes down any more, which only says it is ongoing.
 */
internal fun isRoute(category: String?, flags: Int) = category == Notification.CATEGORY_NAVIGATION && flags and Notification.FLAG_FOREGROUND_SERVICE != 0

private open class EmptyCallbacks : Application.ActivityLifecycleCallbacks {
    override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit
    override fun onActivityStarted(activity: Activity) = Unit
    override fun onActivityResumed(activity: Activity) = Unit
    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivityStopped(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit
    override fun onActivityDestroyed(activity: Activity) = Unit
}
