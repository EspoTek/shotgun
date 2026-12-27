package com.espotek.shotgun.router

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.browse.MediaBrowser
import android.media.session.MediaController
import android.media.session.PlaybackState
import android.os.Bundle
import android.os.SystemClock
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
class MediaRemote private constructor(private val app: MediaApp, private val browser: MediaBrowser, private val controller: MediaController) {

    /** What the app last said about its player. [changed] once it has said anything since the last request. */
    private data class Player(val changed: Boolean, val state: PlaybackState?, val metadata: MediaMetadata?)

    private val player = MutableStateFlow(Player(false, controller.playbackState, controller.metadata))

    private val callback = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) = player.run { value = value.copy(changed = value.changed || state?.state != PlaybackState.STATE_PLAYING, state = state) }
        override fun onMetadataChanged(metadata: MediaMetadata?) = player.run { value = value.copy(changed = true, metadata = metadata) }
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
    suspend fun play(search: String, wanted: (id: String?) -> Boolean = { true }): String {
        val before = player.value.metadata?.title
        request { playFromSearch(search, Bundle.EMPTY) }
        val isPlaying = { it: Player -> wanted(it.metadata?.id) && it.state?.state == PlaybackState.STATE_PLAYING }
        var answer = answer(search, isPlaying)
        // NewPipe can trip over a video that was left paused, while it puts that away, and comes back with it as if it hadn't
        // been asked (seen on a Pixel 5, 2026-12-27). The second time that video is in nobody's way.
        if (answer.hasFailed && before != null && answer.metadata?.title == before) {
            request { playFromSearch(search, Bundle.EMPTY) }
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
                browser.subscribe(id, object : MediaBrowser.SubscriptionCallback() {
                    override fun onChildrenLoaded(parentId: String, children: List<MediaBrowser.MediaItem>) {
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

    /** Plays [item], and whatever comes after it in its list. Returns its title once it is playing. */
    suspend fun play(item: Item): String {
        request { playFromMediaId(item.id, Bundle.EMPTY) }
        return await(shortened(item.title)) { it.state?.state == PlaybackState.STATE_PLAYING }.metadata?.title ?: item.title
    }

    /** Finds [search] without playing it, and returns the app's own id for it, which has to be [wanted]. */
    suspend fun find(search: String, wanted: (id: String?) -> Boolean): String {
        val now = player.value
        if (now.metadata?.id != null && wanted(now.metadata.id) && now.state != null && now.state.bufferedPosition > 0) {
            // It has it already. Asked again it would load it again, and start from the top after a seek.
            if (now.state.state in underway) {
                request { pause() }
                await(search) { it.state?.state == PlaybackState.STATE_PAUSED }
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
            it.metadata?.id != null && wanted(it.metadata.id) && it.state?.state == PlaybackState.STATE_PAUSED && it.state.bufferedPosition > 0
        }
        return found.metadata!!.id!!
    }

    /** Plays what [find] found, from [startMs]. */
    suspend fun playFrom(startMs: Long, what: String): String {
        controller.transportControls.seekTo(startMs)
        request { play() }
        return await(what) { it.state?.state == PlaybackState.STATE_PLAYING }.metadata?.title ?: what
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

    private fun request(ask: MediaController.TransportControls.() -> Unit) {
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

    private val Player.hasFailed get() = state?.state == PlaybackState.STATE_ERROR
    private fun Player.orFail(what: String) = if (hasFailed) throw CantDo("${app.title} couldn't play $what.".sentence()) else this

    companion object {
        private const val CONNECT_MS = 10_000L

        /** NewPipe's own id for the list of all of them, its own and those kept from YouTube. */
        const val PLAYLISTS = "playlists"

        /** NewPipe tries a refused video six times, two seconds apart, before it gives up. */
        private const val ANSWER_MS = 30_000L

        private val underway = setOf(PlaybackState.STATE_PLAYING, PlaybackState.STATE_BUFFERING)

        suspend fun connect(context: Context, app: MediaApp): MediaRemote {
            if (!PhoneAccess.isGranted(context)) throw CantDo("On your phone, open Shotgun's settings and let it control ${app.title}.")
            return try {
                withTimeout(CONNECT_MS) {
                    suspendCancellableCoroutine { waiting ->
                        lateinit var browser: MediaBrowser
                        browser = MediaBrowser(context, app.component, object : MediaBrowser.ConnectionCallback() {
                            override fun onConnected() {
                                if (waiting.isActive) waiting.resume(MediaRemote(app, browser, MediaController(context, browser.sessionToken)))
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

        private val MediaMetadata.id: String? get() = getString(MediaMetadata.METADATA_KEY_MEDIA_ID)
        private val MediaMetadata.title: String? get() = getString(MediaMetadata.METADATA_KEY_TITLE)

        /** A state says where playback was when it was sent. */
        private fun PlaybackState.positionNow(): Long =
            if (state != PlaybackState.STATE_PLAYING) position else position + ((SystemClock.elapsedRealtime() - lastPositionUpdateTime) * playbackSpeed).toLong()

        private fun String.sentence() = replaceFirstChar { it.uppercase() }
    }
}
