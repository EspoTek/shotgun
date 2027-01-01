package com.espotek.shotgun.router

import android.content.ComponentName
import android.content.Context
import android.os.Bundle
import android.os.SystemClock
import android.support.v4.media.MediaBrowserCompat
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaControllerCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.os.bundleOf
import com.espotek.shotgun.CantDo
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeout
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** The media apps the voice button plays things in, by the service a car connects to. */
enum class MediaApp(val title: String, val packageName: String, service: String) {
    NEWPIPE("NewPipe", "org.schabi.newpipe.debug", "org.schabi.newpipe.player.PlayerService"),
    BIBLE("the Bible app", "com.sirma.mobile.bible.android", "youversion.platform.media.service.MediaService"),
    ;

    val component = ComponentName(packageName, service)
}

/** A connection to one media app, made as a car makes it, so nothing has to open on the phone. Main thread only. */
class MediaRemote private constructor(private val app: MediaApp, private val browser: MediaBrowserCompat, private val controller: MediaControllerCompat) {

    /** What the app last said about its player. [changed] once it has said anything since the last request. */
    private data class Player(val changed: Boolean, val state: PlaybackStateCompat?, val metadata: MediaMetadataCompat?)

    private val player = MutableStateFlow(Player(false, controller.playbackState, controller.metadata))

    private val callback = object : MediaControllerCompat.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackStateCompat?) = player.run { value = value.copy(changed = value.changed || state?.state != PlaybackStateCompat.STATE_PLAYING, state = state) }
        override fun onMetadataChanged(metadata: MediaMetadataCompat?) = player.run { value = value.copy(changed = true, metadata = metadata) }
    }

    init {
        controller.registerCallback(callback)
    }

    fun close() {
        controller.unregisterCallback(callback)
        browser.disconnect()
    }

    /**
     * Plays the first thing the app finds for [search], and returns its title once it is playing.
     * [wanted] tells by the app's own id when it is that and no longer the thing before it.
     */
    suspend fun play(search: String, wanted: (id: String?) -> Boolean = { true }): String = start(search, Bundle.EMPTY, wanted)

    /** The same, from where it was left, in NewPipe. With nothing to search for, that is what it played last. */
    suspend fun resume(search: String): String {
        // When this is what plays already, NewPipe just lets it, and nothing would tell that it has found it.
        if (player.value.state?.state in underway) controller.transportControls.pause()
        return start(search, FROM_WHERE_IT_WAS_LEFT) { true }
    }

    private suspend fun start(search: String, extras: Bundle, wanted: (id: String?) -> Boolean): String {
        val before = player.value.metadata?.title
        request { playFromSearch(search, extras) }
        val isPlaying = { it: Player -> wanted(it.metadata?.id) && it.state?.state == PlaybackStateCompat.STATE_PLAYING }
        var answer = answer(search, isPlaying)
        // NewPipe can trip over a video that was left paused, while it puts that away, and comes back with it as if it hadn't
        // been asked (seen on a Pixel 5, 2026-12-27). The second time that video is in nobody's way.
        if (answer.hasFailed && before != null && answer.metadata?.title == before) {
            request { playFromSearch(search, extras) }
            answer = answer(search, isPlaying)
        }
        return answer.orFail(search).metadata?.title ?: search
    }

    /** One thing the app has to offer: something to play, or a list of it. */
    data class Item(val id: String, val title: String)

    /** What is in the list [id], as the app gives it to a car. */
    suspend fun children(id: String): List<Item> = try {
        withTimeout(CONNECT_MS) {
            suspendCancellableCoroutine { waiting ->
                browser.subscribe(id, object : MediaBrowserCompat.SubscriptionCallback() {
                    override fun onChildrenLoaded(parentId: String, children: List<MediaBrowserCompat.MediaItem>) {
                        // It is told again whenever the list changes. Once is enough.
                        browser.unsubscribe(id)
                        if (waiting.isActive) waiting.resume(children.map { Item(it.mediaId!!, it.description.title.toString().trim()) })
                    }

                    override fun onError(parentId: String) {
                        if (waiting.isActive) waiting.resumeWithException(CantDo("${app.title} won't show me that.".sentence()))
                    }
                })
                waiting.invokeOnCancellation { browser.unsubscribe(id) }
            }
        }
    } catch (e: TimeoutCancellationException) {
        throw CantDo("${app.title} didn't answer.".sentence(), e)
    }

    /** What the app finds for [what], of every kind it knows. */
    suspend fun search(what: String): List<Item> = try {
        withTimeout(ANSWER_MS) {
            suspendCancellableCoroutine { waiting ->
                browser.search(what, null, object : MediaBrowserCompat.SearchCallback() {
                    override fun onSearchResult(query: String, extras: Bundle?, items: List<MediaBrowserCompat.MediaItem>) {
                        if (waiting.isActive) waiting.resume(items.map { Item(it.mediaId!!, it.description.title.toString().trim()) })
                    }

                    override fun onError(query: String, extras: Bundle?) {
                        if (waiting.isActive) waiting.resumeWithException(CantDo("${app.title} couldn't search for $what.".sentence()))
                    }
                })
            }
        }
    } catch (e: TimeoutCancellationException) {
        throw CantDo("${app.title} didn't answer.".sentence(), e)
    }

    /** Plays [item], and whatever comes after it in its list. Returns its title once it is playing. */
    suspend fun play(item: Item): String {
        request { playFromMediaId(item.id, Bundle.EMPTY) }
        return await(shortened(item.title)) { it.state?.state == PlaybackStateCompat.STATE_PLAYING }.metadata?.title ?: item.title
    }

    /** Finds [search] without playing it, and returns the app's own id for it, which has to be [wanted]. */
    suspend fun find(search: String, wanted: (id: String?) -> Boolean): String {
        val now = player.value
        if (now.metadata?.id != null && wanted(now.metadata.id) && now.state != null && now.state.bufferedPosition > 0) {
            // It has it already. Asked again it would load it again, and start from the top after a seek.
            if (now.state.state in underway) {
                request { pause() }
                await(search) { it.state?.state == PlaybackStateCompat.STATE_PAUSED }
            }
            return now.metadata.id!!
        }
        request {
            // An app that is playing would go straight on with what it finds.
            pause()
            prepareFromSearch(search, Bundle.EMPTY)
        }
        // It says it's paused before it has loaded anything, and forgets a seek it is sent then.
        val found = await(search) {
            it.metadata?.id != null && wanted(it.metadata.id) && it.state?.state == PlaybackStateCompat.STATE_PAUSED && it.state.bufferedPosition > 0
        }
        return found.metadata!!.id!!
    }

    /** Plays what [find] found, from [startMs]. */
    suspend fun playFrom(startMs: Long, what: String): String {
        controller.transportControls.seekTo(startMs)
        request { play() }
        return await(what) { it.state?.state == PlaybackStateCompat.STATE_PLAYING }.metadata?.title ?: what
    }

    /**
     * Pauses once the item now playing reaches [endMs]. Gives up if the driver has paused it, or
     * gone on to something else, before then.
     */
    suspend fun pauseAt(endMs: Long) {
        val id = player.value.metadata?.id
        while (true) {
            val (_, state, metadata) = player.value
            if (metadata?.id != id || state == null || state.state !in underway) return
            val left = endMs - state.positionNow()
            if (left <= 0) return controller.transportControls.pause()
            delay(left.coerceAtMost(500))
        }
    }

    private fun request(ask: MediaControllerCompat.TransportControls.() -> Unit) {
        // An app that is playing something goes on with it until it has found the new thing.
        player.value = player.value.copy(changed = false)
        controller.transportControls.ask()
    }

    private suspend fun await(what: String, ready: (Player) -> Boolean): Player = answer(what, ready).orFail(what)

    /** Once it is [ready], or has failed. */
    private suspend fun answer(what: String, ready: (Player) -> Boolean): Player = try {
        withTimeout(ANSWER_MS) { player.first { it.changed && (it.hasFailed || ready(it)) } }
    } catch (e: TimeoutCancellationException) {
        throw CantDo("${app.title} didn't play $what.".sentence(), e)
    }

    private val Player.hasFailed get() = state?.state == PlaybackStateCompat.STATE_ERROR
    private fun Player.orFail(what: String) = if (hasFailed) throw CantDo("${app.title} couldn't play $what.".sentence()) else this

    companion object {
        private const val CONNECT_MS = 10_000L

        /** NewPipe's own id for the list of all of them, its own and those kept from YouTube. */
        const val PLAYLISTS = "playlists"

        /** Has NewPipe, our own build of it, play a thing from where it was left. Without this it starts it over. */
        private val FROM_WHERE_IT_WAS_LEFT = bundleOf("resume_playback" to true)

        /** NewPipe tries a refused video six times, two seconds apart, before it gives up. */
        private const val ANSWER_MS = 30_000L

        private val underway = setOf(PlaybackStateCompat.STATE_PLAYING, PlaybackStateCompat.STATE_BUFFERING)

        suspend fun connect(context: Context, app: MediaApp): MediaRemote {
            if (!PhoneAccess.isGranted(context)) throw CantDo("On your phone, open Shotgun's settings and let it control ${app.title}.")
            return try {
                withTimeout(CONNECT_MS) {
                    suspendCancellableCoroutine { waiting ->
                        lateinit var browser: MediaBrowserCompat
                        browser = MediaBrowserCompat(context, app.component, object : MediaBrowserCompat.ConnectionCallback() {
                            override fun onConnected() {
                                if (waiting.isActive) waiting.resume(MediaRemote(app, browser, MediaControllerCompat(context, browser.sessionToken)))
                            }

                            override fun onConnectionFailed() {
                                if (waiting.isActive) waiting.resumeWithException(CantDo("${app.title} isn't installed, or won't let me in.".sentence()))
                            }
                        }, null)
                        waiting.invokeOnCancellation { browser.disconnect() }
                        browser.connect()
                    }
                }
            } catch (e: TimeoutCancellationException) {
                throw CantDo("${app.title} didn't start.".sentence(), e)
            }
        }

        private val MediaMetadataCompat.id: String? get() = getString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID)
        private val MediaMetadataCompat.title: String? get() = getString(MediaMetadataCompat.METADATA_KEY_TITLE)

        /** A state says where playback was when it was sent. */
        private fun PlaybackStateCompat.positionNow(): Long =
            if (state != PlaybackStateCompat.STATE_PLAYING) position else position + ((SystemClock.elapsedRealtime() - lastPositionUpdateTime) * playbackSpeed).toLong()

        private fun String.sentence() = replaceFirstChar { it.uppercase() }
    }
}
