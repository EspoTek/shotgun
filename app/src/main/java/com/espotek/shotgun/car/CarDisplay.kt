package com.espotek.shotgun.car

import android.app.Presentation
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.SystemClock
import android.util.Log
import android.view.InputDevice
import android.view.MotionEvent
import android.view.Surface
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import androidx.car.app.SurfaceContainer
import com.espotek.shotgun.App
import com.espotek.shotgun.stage.Host
import com.espotek.shotgun.stage.Stage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.hypot

/**
 * The page on the car's screen. AARE gives a bare surface to draw on; a display of the app's own, which nothing else
 * can see, sends what is on it there, and a window on that display holds the [Stage].
 *
 * It outlives the surface: the display, with the page on it, is kept for a while with nowhere to go, so that it is
 * there at once when the voice button is pressed again. Main thread only.
 */
internal class CarDisplay(private val app: App, private val host: Host) {
    /** The surface AARE gave, while it is the app's to draw on. */
    private class Given(val surface: Surface, val width: Int, val height: Int, val dpi: Int)

    private class Shown(val display: VirtualDisplay, val window: Presentation, val stage: Stage, val finger: Finger, val dpi: Int)

    private var given: Given? = null
    private var shown: Shown? = null
    private var ending: Job? = null

    /** Null while there is no page for it to touch. */
    val finger get() = shown?.finger

    /** The car's dark mode. */
    var night = true
        set(value) {
            field = value
            shown?.stage?.night = value
        }

    /** Shows the page on [container]'s surface. The same one is offered again when AARE shows the app again. */
    fun take(container: SurfaceContainer) {
        val surface = container.surface
        if (surface == null || !surface.isValid) {
            // It has gone since: the one that takes its place is on its way.
            Log.w(TAG, "The car's surface can't be drawn on")
            return
        }
        ending?.cancel()
        val before = given
        val now = Given(surface, container.width, container.height, container.dpi)
        given = now
        put(now)
        before?.surface?.release()
    }

    private fun put(on: Given) {
        // The page is laid out afresh for another size, but a window keeps the density it was made with.
        if (shown?.dpi != on.dpi) close()
        val now = shown
        if (now == null) {
            shown = make(on)
        } else {
            now.display.resize(on.width, on.height, on.dpi)
            now.display.surface = on.surface
        }
        shown!!.stage.shown(true)
    }

    private fun make(on: Given): Shown {
        val displays = app.getSystemService(DisplayManager::class.java)
        val display = displays.createVirtualDisplay("Shotgun", on.width, on.height, on.dpi, on.surface, DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY)
        val window = Presentation(app, display.display)
        val stage = Stage(window.context, com.espotek.shotgun.live.Surface.CAR, host)
        stage.night = night
        window.setContentView(stage)
        window.window!!.run {
            // With the focus here, the keyboard of whoever holds the phone would type nowhere.
            addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE)
            setWindowAnimations(0)
            setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
        }
        val finger = Finger(app.scope, ViewConfiguration.get(window.context).scaledTouchSlop, touching(window.window!!.decorView))
        val made = Shown(display, window, stage, finger, on.dpi)
        window.setOnDismissListener { lost(made) }
        window.show()
        return made
    }

    /** Lets go of the surface. It is AARE's again as soon as this returns; the page is kept for a while. */
    fun letGo() {
        val gone = given ?: return
        given = null
        shown?.display?.surface = null
        gone.surface.release()
        shown?.finger?.forget()
        shown?.stage?.shown(false)
        ending?.cancel()
        ending = app.scope.launch {
            delay(KEPT_MS)
            close()
        }
    }

    /** Android took the window away, as it does when its display goes. */
    private fun lost(which: Shown) {
        if (shown !== which) return
        Log.w(TAG, "The car's window was taken away")
        shown = null
        which.stage.close()
        which.display.release()
        given?.let { if (it.surface.isValid) put(it) }
    }

    private fun close() {
        val gone = shown ?: return
        shown = null
        gone.finger.forget()
        gone.stage.close()
        gone.window.setOnDismissListener(null)
        gone.window.dismiss()
        gone.display.release()
    }

    /** Where a drag starts if nothing was tapped before it. */
    fun middle() = Spot((given?.width ?: 0) / 2f, (given?.height ?: 0) / 2f)

    private companion object {
        const val TAG = "CarDisplay"
        const val KEPT_MS = 10 * 60_000L
    }
}

/** Touches [view] as Android does for a finger on a touch screen. */
private fun touching(view: View): (Int, Spot) -> Unit {
    val self = arrayOf(MotionEvent.PointerProperties().apply { toolType = MotionEvent.TOOL_TYPE_FINGER })
    var downSince = 0L
    return { action, spot ->
        val now = SystemClock.uptimeMillis()
        if (action == MotionEvent.ACTION_DOWN) downSince = now
        val at = MotionEvent.PointerCoords().apply { x = spot.x; y = spot.y; pressure = 1f; size = 1f }
        val event = MotionEvent.obtain(downSince, now, action, 1, self, arrayOf(at), 0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0)
        view.dispatchTouchEvent(event)
        event.recycle()
    }
}

/** A place on the page, in the display's pixels. */
internal data class Spot(val x: Float, val y: Float)

/**
 * A finger on the page, made up from what AARE tells: where a tap was, and how far a drag went but not where. So a drag
 * starts where the last tap was, or in the middle, and is over once nothing has come for a moment. Main thread only.
 *
 * To AARE the drag goes on while the finger rests, so it passes on every pixel that one moves after that. As a touch of
 * their own those few would be a tap, on something nobody aimed at. So the page is told of a drag only once it has gone
 * further than [slop], which is as far as a finger may slip in a tap.
 */
internal class Finger(private val scope: CoroutineScope, private val slop: Int, private val touch: (action: Int, at: Spot) -> Unit) {
    private var from = Spot(0f, 0f)
    private var at = from
    private var isDown = false
    private var isDragging = false
    private var lifting: Job? = null
    private var lastTap: Spot? = null

    fun tap(x: Float, y: Float) {
        up(MotionEvent.ACTION_UP)
        at = Spot(x, y)
        lastTap = at
        down()
        // Not at once, so that a button gets to look pressed.
        liftIn(TAP_MS)
    }

    /** [dx] and [dy] are from where it is to where it was. */
    fun drag(dx: Float, dy: Float, middle: Spot) {
        if (!isDragging) {
            up(MotionEvent.ACTION_UP)
            from = lastTap ?: middle
            at = from
            isDragging = true
        }
        val to = Spot(at.x - dx, at.y - dy)
        if (!isDown && hypot(to.x - from.x, to.y - from.y) > slop) {
            at = from
            down()
        }
        at = to
        if (isDown) touch(MotionEvent.ACTION_MOVE, at)
        liftIn(STILL_MS)
    }

    /** The drag ended in a throw. The page works out how fast from the last moves, so it has to end now. */
    fun fling() {
        if (isDragging) up(MotionEvent.ACTION_UP)
    }

    /** The next page can have another size, so where the last tap was means nothing to it. */
    fun forget() {
        up(MotionEvent.ACTION_CANCEL)
        lastTap = null
    }

    private fun down() {
        isDown = true
        touch(MotionEvent.ACTION_DOWN, at)
    }

    private fun up(how: Int) {
        lifting?.cancel()
        if (isDown) touch(how, at)
        isDown = false
        isDragging = false
    }

    private fun liftIn(ms: Long) {
        lifting?.cancel()
        lifting = scope.launch {
            delay(ms)
            up(MotionEvent.ACTION_UP)
        }
    }

    private companion object {
        const val TAP_MS = 40L
        const val STILL_MS = 120L
    }
}
