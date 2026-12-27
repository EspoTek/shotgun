package com.espotek.shotgun.car

import android.content.Context
import android.os.SystemClock
import android.util.Log
import android.view.View
import android.widget.FrameLayout
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Nav
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Surface
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.phone.Settings
import com.espotek.shotgun.router.MapApp
import com.espotek.shotgun.router.PhoneAccess
import com.espotek.shotgun.router.packageName
import com.espotek.shotgun.stage.Host
import com.espotek.shotgun.stage.Stage
import com.espotek.shotgun.voice.Mic
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import net.prototux.aare.car.Car
import net.prototux.aare.car.CarFront
import net.prototux.aare.car.MediaButton
import net.prototux.aare.car.Playing
import net.prototux.aare.launch.AppView
import net.prototux.aare.privileged.Privileged

/**
 * All of the car's screen: the theme's page, which fills it, or once there have been directions the map app, with a [Rail] to come back.
 * The way to the map again is what the page shows of the directions. Main thread only.
 */
class CarScreen(private val app: App) : CarFront, Host {
    private var car: Car? = null
    private val carMic = CarMic { car }
    override val mic: Mic get() = carMic

    /** What there is while it is on a car's screen. */
    private inner class Shown(val window: Context) {
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
        val rail = Rail(window, onHome = { show(map = false) }, onClose = ::closeMap)
        val stage = Stage(window, Surface.CAR, this@CarScreen).also { it.night = isNight }
        val bar = VoiceBar(window, onDone = { app.conversation.finish() }, onAnswer = { app.conversation.answer(it) })
        val card = MessageCard(window, onTap = app.messages::dismiss)
        var map: AppView? = null
        var which: MapApp? = null
        var isMapSeen = false

        val root = FrameLayout(window).apply {
            addView(stage)
            addView(rail, FrameLayout.LayoutParams(rail.wide, FrameLayout.LayoutParams.MATCH_PARENT))
            addView(bar, VoiceBar.place(window, rail.wide))
            addView(card, MessageCard.place(window, rail.wide))
        }
    }

    private var shown: Shown? = null
    private var isNight = true

    /** There is a car, and this is on it. */
    val isThere get() = shown != null

    // --- from the car

    override fun show(window: Context, car: Car): View {
        this.car = car
        val now = Shown(window)
        shown = now
        now.scope.launch { app.live.state.map { it.voice }.distinctUntilChanged().collect(::said) }
        now.scope.launch {
            app.live.state.map { it.message }.distinctUntilChanged().collect { message ->
                message?.let(now.card::show)
                arrange(now)
            }
        }
        arrange(now)
        // Directions that are running already, from before the link dropped or from the phone, belong here now.
        val before = left?.takeIf { SystemClock.elapsedRealtime() - it.at < DROPPED_MS }?.map
        left = null
        (before ?: running())?.let { which -> now.scope.launch { bring(which) } }
        return now.root
    }

    /** The map that was open when the car went, which may only have dropped the link. */
    private class Left(val map: MapApp, val at: Long)

    private var left: Left? = null

    /** The map app that shows the way now, as far as it says. */
    private fun running() = app.live.state.value.nav?.let { nav -> MapApp.entries.firstOrNull { it.title == nav.app } }

    private suspend fun bring(which: MapApp) {
        try {
            directions(which, null)
        } catch (e: CantDo) {
            Log.w(TAG, "${which.title} runs, and can't be shown: ${e.message}")
        }
    }

    override fun hide() {
        val gone = shown ?: return
        shown = null
        car = null
        // Half a sentence isn't acted on, and nobody is there to answer. What was agreed to is still done.
        if (app.actions.startedBy === this && needsDriver(app.live.state.value.voice)) app.conversation.cancel()
        gone.scope.cancel()
        left = gone.which?.let { Left(it, SystemClock.elapsedRealtime()) }
        gone.map?.close(andApp = false)
        gone.stage.shown(false)
        gone.stage.close()
    }

    /** Pressed while it listens, that was all; while it asks something, the driver has heard enough and answers. */
    override fun voiceButton() {
        if (!carMic.hangUp() && !app.conversation.skipQuestion()) app.actions.listen(this)
    }

    override fun homeButton() = show(map = false)

    override fun backButton() {
        val now = shown ?: return
        when {
            app.live.state.value.voice.phase != Phase.IDLE -> app.conversation.cancel()
            now.isMapSeen -> now.map!!.back()
        }
    }

    override fun media(what: MediaButton) = try {
        app.sources.media(what.name.lowercase())
    } catch (e: CantDo) {
        // A button on the wheel for something that isn't playing: there is nothing to say to it.
        Log.i(TAG, "${what.name}: ${e.message}")
        Unit
    }

    override val playing: Flow<Playing?> = app.live.state.map { it.media }.distinctUntilChanged().map { media ->
        media?.let {
            val since = if (it.playing) System.currentTimeMillis() - it.at else 0
            Playing(it.app, it.title, it.artist, it.playing, it.position + since, it.duration)
        }
    }

    override fun night(isNight: Boolean) {
        this.isNight = isNight
        shown?.stage?.night = isNight
    }

    // --- from the page

    /** There is only the map to leave for. */
    override fun leave() = openMap()

    override fun openMap() {
        val now = shown ?: return
        if (now.map != null) return show(map = true)
        val which = running() ?: throw CantDo("There is no map open.")
        now.scope.launch { bring(which) }
    }

    override fun openSettings(): Unit = throw CantDo("Settings are on the phone, not in the car.")

    // --- the map

    /**
     * Starts directions in [which], here on the car's screen, and comes back once it is there; without a [link], those it is showing
     * already. The phone stays locked, if it is: see [AppView].
     */
    suspend fun directions(which: MapApp, link: String?) {
        val now = shown ?: throw CantDo("The car isn't connected.")
        if (!Privileged.now()) throw CantDo("Shizuku is off on your phone, so I can't open ${which.title} here.")
        if (now.which != which) {
            closeMap()
            val there = CompletableDeferred<AppView.Is>()
            val map = AppView(now.window, which.packageName, link, now.window.resources.displayMetrics.densityDpi) {
                if (it != AppView.Is.Starting) there.complete(it)
                if (it is AppView.Is.Gone) mapGone(it)
            }
            now.map = map
            now.which = which
            // Over the page, under the rest. It keeps its size when it isn't seen: a new one would have it draw itself all over again.
            now.root.addView(map, 1, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT).apply { leftMargin = now.rail.wide })
            now.stage.map = Nav(which.title, "/_app/${which.packageName}.png", which.title, "Tap for the map")
            show(map = true)
            when (val outcome = withTimeoutOrNull(MAP_MS) { there.await() }) {
                AppView.Is.There -> return
                else -> {
                    Log.w(TAG, "${which.title}: ${outcome ?: "no answer"}")
                    closeMap()
                    throw CantDo("${which.title} didn't open.")
                }
            }
        }
        link?.let(now.map!!::open)
        show(map = true)
    }

    private fun mapGone(how: AppView.Is.Gone) {
        Log.w(TAG, "The map is gone: ${how.why}")
        closeMap()
    }

    private fun closeMap() {
        val now = shown ?: return
        val map = now.map ?: return
        now.map = null
        now.which = null
        now.stage.map = null
        show(map = false)
        map.visibility = View.INVISIBLE
        // Not now.scope: when the car goes meanwhile, the app has to end all the same.
        app.scope.launch {
            PhoneAccess.connected.value?.leaveRoute(map.packageName)
            map.close(andApp = true)
            now.root.removeView(map)
        }
    }

    // --- which of them is seen

    private fun show(map: Boolean) {
        val now = shown ?: return
        now.isMapSeen = map && now.map != null
        arrange(now)
    }

    private fun said(voice: Voice) {
        val now = shown ?: return
        now.bar.show(voice)
        arrange(now)
    }

    private fun arrange(now: Shown) {
        val isTalking = app.live.state.value.voice.phase != Phase.IDLE
        val seen = seen(now.isMapSeen, isTalking, app.settings.overMap)
        now.stage.visibility = if (seen.page) View.VISIBLE else View.INVISIBLE
        now.stage.shown(seen.page)
        // Not gone: its surface would go with it, and the map would start again.
        now.map?.visibility = if (seen.page) View.INVISIBLE else View.VISIBLE
        now.bar.visibility = if (seen.bar) View.VISIBLE else View.GONE
        now.card.visibility = if (seen.page || app.live.state.value.message == null) View.GONE else View.VISIBLE
        now.rail.visibility = if (seen.page) View.GONE else View.VISIBLE
    }

    private companion object {
        const val TAG = "CarScreen"

        /** Shizuku starts a process for it, and the map app has to start too. */
        const val MAP_MS = 20_000L

        /** A car that comes back sooner than this never really went. */
        const val DROPPED_MS = 5 * 60_000L
    }
}

internal data class Seen(val page: Boolean, val bar: Boolean)

/** While the driver talks over the map, it is answered as they chose: in a bar on it, or on the whole screen, which then goes back to the map. */
internal fun seen(isMapSeen: Boolean, isTalking: Boolean, overMap: Settings.OverMap) = when {
    !isMapSeen -> Seen(page = true, bar = false)
    !isTalking -> Seen(page = false, bar = false)
    overMap == Settings.OverMap.BAR -> Seen(page = false, bar = true)
    else -> Seen(page = true, bar = false)
}

/**
 * It can't go on without the driver: they are speaking, or have a question to answer. The microphone doesn't say: when the car closes it,
 * that means "that was all", and the words are still being worked out.
 */
internal fun needsDriver(voice: Voice) = voice.phase == Phase.LISTENING || voice.prompt != null
