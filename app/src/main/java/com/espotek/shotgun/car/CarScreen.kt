package com.espotek.shotgun.car

import android.content.Context
import android.content.pm.PackageManager
import android.os.SystemClock
import android.util.Log
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Nav
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Surface
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.router.MapApp
import com.espotek.shotgun.router.PhoneAccess
import com.espotek.shotgun.router.endCall
import com.espotek.shotgun.router.isInCall
import com.espotek.shotgun.router.link
import com.espotek.shotgun.router.packageName
import com.espotek.shotgun.router.takeCall
import com.espotek.shotgun.stage.Host
import com.espotek.shotgun.stage.Stage
import com.espotek.shotgun.voice.Cue
import com.espotek.shotgun.voice.Mic
import java.io.IOException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull
import net.prototux.aare.car.Car
import net.prototux.aare.car.CarFront
import net.prototux.aare.car.MediaButton
import net.prototux.aare.car.Playing
import net.prototux.aare.auto.AutoView
import net.prototux.aare.privileged.Privileged

/**
 * All of the car's screen: the theme's page on the left, beside the map: whoever drives sits on the right. A drive begins with a map, and the page fills the screen until that is there, and
 * when it is closed. A [SizeButton] on the map has it fill the screen, and makes room for the page again. Main thread only.
 */
class CarScreen(private val app: App) : CarFront, Host {
    private var car: Car? = null
    override val mic: Mic = CarMic { car }

    /** What there is while it is on a car's screen. */
    private inner class Shown(val window: Context, val width: Int) {
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
        val size = SizeButton(window, onClick = ::swap).also { it.night(isNight) }
        val stage = Stage(window, Surface.CAR, this@CarScreen).also { it.night = isNight }

        /** Black, all round the page: the owner's Pioneer hides a few pixels of the picture at its edges, and doesn't say so. */
        val edge = (EDGE_DP * window.resources.displayMetrics.density).toInt()

        /** How wide the page is with the map beside it: 364 on the owner's car, which leaves 548 for the map. */
        val beside = width * 2 / 5
        var map: AutoView? = null
        var which: MapApp? = null

        /** The same, and the one on its way, which takes seconds. Null once the driver has closed it. */
        var wanted: MapApp? = null
        var isMapSeen = false
        var isSelecting = false

        /** The map has the page's place too. */
        var isMapWide = false

        /** The page is needed: somebody speaks, or something is said. */
        var isTalking = false

        /** There is a list to choose from, of names that need the width of the screen. */
        var isChoosing = false

        val root = FrameLayout(window).apply {
            addView(stage)
            addView(size)
        }

        /** Over all of it. Not when the link only dropped: that is in the middle of a drive. */
        val opening: Opening? = if (isBack()) null else Opening(window, app.themes.current.value, onOver = ::opened).also(root::addView)

        private fun opened(): Unit = root.removeView(opening)
    }

    private var shown: Shown? = null

    /** When the car went, by [SystemClock.elapsedRealtime]. */
    private var goneAt: Long? = null

    /** A car that comes back this soon never really went. */
    private fun isBack() = goneAt?.let { SystemClock.elapsedRealtime() - it < DROPPED_MS } == true
    private var isNight = true

    /** There is a car, and this is on it. */
    val isThere get() = shown != null

    // --- from the car

    override fun show(window: Context, width: Int, car: Car): View {
        this.car = car
        val now = Shown(window, width)
        shown = now
        now.stage.shown(true)
        arrange(now)
        now.scope.launch {
            app.live.state.map { (it.voice.options.size > A_FEW) to (it.voice.phase != Phase.IDLE) }.distinctUntilChanged().collect { (isChoosing, isTalking) ->
                now.isChoosing = isChoosing
                now.isTalking = isTalking
                arrange(now)
            }
        }
        now.scope.launch {
            app.live.state.map { it.nav?.title }.distinctUntilChanged().collect { now.map?.appChanged() }
        }
        now.wanted = firstMap(isBack(), left, running())
        now.scope.launch {
            car.voicesAreHeard()
            app.cues.play(Cue.CONNECTED, withMusic = false)
            // The driver may have asked for another meanwhile, or for none.
            now.wanted?.let { bring(it) }
        }
        return now.root
    }

    override fun seen() {
        shown?.opening?.start()
    }

    /** The map that was open when the car went, which may only have dropped the link. */
    private var left: MapApp? = null

    /** The map app that shows the way now, as far as it says. */
    private fun running() = app.live.state.value.nav?.let { nav -> MapApp.entries.firstOrNull { it.title == nav.app } }

    /** Nobody asked just now, so nobody is told when it can't be. */
    private suspend fun bring(which: MapApp) {
        try {
            mapFor(which)
        } catch (e: CantDo) {
            Log.w(TAG, "${which.title} can't be shown: ${e.message}")
            shown?.let { if (it.map == null) it.wanted = null }
        }
    }

    override fun hide() {
        val gone = shown ?: return
        shown = null
        car = null
        // Half a sentence isn't acted on, and nobody is there to answer. What was agreed to is still done.
        if (app.actions.startedBy === this && needsDriver(app.live.state.value.voice)) app.conversation.cancel()
        // Before what brings it is cancelled, and gives up on it.
        left = gone.wanted
        gone.scope.cancel()
        goneAt = SystemClock.elapsedRealtime()
        gone.map?.close()
        gone.stage.shown(false)
        gone.stage.close()
    }

    /** On the phone there is nothing to say to this, so then it hangs up. */
    override fun voiceButton() {
        when {
            app.conversation.press() -> Unit
            isInCall(app) -> endCallButton()
            else -> app.actions.listen(this)
        }
    }

    override fun endCallButton() = try {
        endCall(app)
    } catch (e: CantDo) {
        Log.w(TAG, "The call goes on: ${e.message}")
        Unit
    }

    override fun takeCallButton() = takeCall(app)

    /** See [Car.callsThroughCar]. */
    suspend fun callsThroughCar() = car?.callsThroughCar() == true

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
        shown?.map?.night(isNight)
        shown?.size?.night(isNight)
    }

    // --- from the page

    /** There is only the map to leave for. */
    override fun leave() = openMap()

    override fun openMap() {
        val now = shown ?: return
        if (now.map != null) return show(map = true)
        now.scope.launch { bring(mapToOpen) }
    }

    override fun openSettings(): Unit = throw CantDo("Settings are on the phone, not in the car.")

    // --- the map

    /** One at a time: the driver can ask for directions, or for the other app, while the first map of the drive is still on its way. */
    private val selecting = Mutex()

    /**
     * Select the app before sending a destination. Android Auto may still have the previous app on screen.
     */
    private suspend fun mapFor(which: MapApp, replaceRoute: Boolean = false): AutoView {
        val now = shown ?: throw CantDo("The car isn't connected.")
        if (!Privileged.now()) throw CantDo("Shizuku is off on your phone, so I can't open ${which.title} here.")
        if (which == MapApp.WAZE && app.packageManager.checkPermission(android.Manifest.permission.ACCESS_FINE_LOCATION, which.packageName) != PackageManager.PERMISSION_GRANTED) {
            throw CantDo("Allow precise location in Waze on your phone first.")
        }
        // Check permissions before abandoning the old route.
        if (replaceRoute) {
            stopWaze()
            PhoneAccess.connected.value?.leaveRoute(MapApp.GOOGLE_MAPS.packageName)
        }
        return selecting.withLock { select(now, which) }
    }

    private suspend fun select(now: Shown, which: MapApp): AutoView {
        if (shown !== now) throw CantDo("The car disconnected.")
        val map = now.map ?: newMap(now)
        now.wanted = which
        now.isSelecting = map.selected != which.packageName
        show(map = true)
        try {
            withTimeoutOrNull(MAP_MS) { map.select(which.packageName) }
                ?: throw IOException("${which.title} didn't open.")
            now.which = which
            now.stage.map = Nav(which.title, "/_app/${which.packageName}.png", which.title, "Tap for the map")
            return map
        } catch (e: IOException) {
            throw CantDo("I couldn't select ${which.title} in Android Auto.", e)
        } finally {
            // It failed, or the driver said never mind: a map that isn't any app's is no use.
            if (now.which == null && shown?.map === map) closeMap()
            now.wanted = now.which
            now.isSelecting = false
            if (shown === now) arrange(now)
        }
    }

    /** With nowhere to go. A route that runs goes on. */
    suspend fun openMap(which: MapApp) {
        mapFor(which)
    }

    suspend fun directions(which: MapApp, place: String, choose: suspend (List<String>) -> String) {
        // End the old trip first so this destination can't be added as a stop.
        val map = mapFor(which, replaceRoute = true)
        try {
            when (which) {
                MapApp.GOOGLE_MAPS -> map.open(which.packageName, which.link(place))
                MapApp.WAZE -> {
                    val choice = choose(map.searchWaze(place))
                    if (shown?.map !== map) throw CantDo("The car disconnected.")
                    map.goWaze(choice)
                }
            }
        } catch (e: CantDo) {
            throw e
        } catch (e: IOException) {
            Log.w(TAG, "Couldn't open ${which.title}", e)
            throw CantDo(e.message ?: "${which.title} didn't open.", e)
        }
    }

    private fun newMap(now: Shown): AutoView {
        lateinit var map: AutoView
        map = AutoView(now.window, now.width, isNight) {
            when (it) {
                AutoView.Is.Black -> again(map)
                is AutoView.Is.Gone -> mapGone(it)
            }
        }
        now.map = map
        // Under the page. It is there when it isn't seen, too: a new one takes a few seconds.
        now.root.addView(map, 0, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT).apply { leftMargin = if (now.isMapWide) 0 else now.beside })
        return map
    }

    /** Another map in the place of [black]. The route runs on the phone meanwhile, and is there again when this is. */
    private fun again(black: AutoView) {
        val now = shown ?: return
        Log.w(TAG, "The map is black: another one")
        black.close()
        now.root.removeView(black)
        newMap(now)
        val which = now.wanted ?: return
        now.scope.launch {
            try {
                val map = mapFor(which)
                black.pending?.let(map::open)
            } catch (e: CantDo) {
                Log.w(TAG, "Couldn't reopen ${which.title}", e)
            }
        }
    }

    private fun mapGone(how: AutoView.Is.Gone) {
        Log.w(TAG, "The map is gone: ${how.why}")
        closeMap()
    }

    /** The one there is, seen or not, or on its way. */
    val mapApp get() = shown?.wanted

    /** Which one "the map" is, when there may be none. */
    val mapToOpen get() = mapApp ?: running() ?: USUAL

    private suspend fun stopWaze() {
        try {
            shown?.map?.stopWaze()
        } catch (e: IOException) {
            throw CantDo("I couldn't stop Waze. End the route in Waze first.", e)
        }
    }

    /** The map closes whatever Waze does: the driver can't reach the phone to end the route there. */
    suspend fun endDirections() {
        try {
            shown?.map?.stopWaze()
        } catch (e: IOException) {
            throw CantDo("The map is closed, but Waze may still be giving directions.", e)
        } finally {
            closeMap(route = mapApp)
        }
    }

    /** Only when the driver says so: it stays when they have arrived, and when they have left the route. Ends the [route] of that app too. */
    private fun closeMap(route: MapApp? = shown?.which) {
        val now = shown ?: return
        now.wanted = null
        val map = now.map ?: return
        now.map = null
        now.which = null
        now.isMapWide = false
        now.stage.map = null
        show(map = false)
        map.visibility = View.INVISIBLE
        // Not now.scope: when the car goes meanwhile, the app has to end all the same.
        app.scope.launch {
            if (route == MapApp.GOOGLE_MAPS) PhoneAccess.connected.value?.leaveRoute(route.packageName)
            map.close()
            now.root.removeView(map)
        }
    }

    // --- which of them is seen

    private fun show(map: Boolean) {
        val now = shown ?: return
        now.isMapSeen = map && now.map != null
        arrange(now)
    }

    private fun swap() {
        val now = shown ?: return
        now.isMapWide = !now.isMapWide
        arrange(now)
    }

    private fun arrange(now: Shown) {
        // Leave the launcher underneath the page while choosing an app. Its touches and icons are private to Shotgun.
        val isBeside = now.isMapSeen && !now.isChoosing && !now.isSelecting
        val isWide = isBeside && now.isMapWide
        // While somebody speaks the page lies over the map. The map keeps its size: it takes a second or two to get used to another.
        now.stage.visibility = if (isWide && !now.isTalking) View.INVISIBLE else View.VISIBLE
        now.map?.let { map ->
            val margins = map.layoutParams as FrameLayout.LayoutParams
            val left = if (now.isMapWide) 0 else now.beside
            if (margins.leftMargin != left) map.layoutParams = margins.apply { leftMargin = left }
        }
        now.stage.isBesideMap = isBeside
        // Next to the map there is no edge of the screen on that side.
        now.stage.setPadding(now.edge, now.edge, if (isBeside) 0 else now.edge, now.edge)
        now.stage.layoutParams = FrameLayout.LayoutParams(if (isBeside) now.beside else FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT, Gravity.START)
        // Not gone: its surface would go with it, and the map would start again.
        now.map?.visibility = if (isBeside || now.isSelecting) View.VISIBLE else View.INVISIBLE
        now.size.visibility = if (isBeside) View.VISIBLE else View.GONE
        now.size.place(isWide, now.which == MapApp.WAZE)
    }

    private companion object {
        const val TAG = "CarScreen"

        const val EDGE_DP = 12

        /** Yes and no fit next to the map. */
        const val A_FEW = 2

        /** Shizuku starts a process for it, and the map app has to start too. */
        const val MAP_MS = 25_000L

        const val DROPPED_MS = 5 * 60_000L
    }
}

/** What directions are given in too, unless another is asked for. */
private val USUAL = MapApp.GOOGLE_MAPS

/**
 * The map to show as the car comes. Directions that are [running] already, on the phone, belong on its screen. Without any, a drive begins with a map all the same, as it does with Android
 * Auto. When only the link dropped ([isBack]) it is the one that was [left], and one that the driver had closed stays closed.
 */
internal fun firstMap(isBack: Boolean, left: MapApp?, running: MapApp?): MapApp? = if (isBack) left ?: running else running ?: USUAL

/**
 * It can't go on without the driver: they are speaking, or have a question to answer.
 */
internal fun needsDriver(voice: Voice) = voice.phase == Phase.LISTENING || voice.prompt != null
