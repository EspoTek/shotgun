package net.prototux.aare.launch

import android.annotation.SuppressLint
import android.content.Context
import android.os.Parcel
import android.os.SystemClock
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import android.view.SurfaceHolder
import android.view.SurfaceView

/**
 * An ordinary app of the phone's, [packageName], in a view, opened with [first] (see [launcherMayView]), or as it is without: it runs on a display of its own that the launcher's helper makes, by way of
 * Shizuku, and draws here. That display counts as unlocked, whether the phone is or not, so nothing has to be done on the phone.
 * Main thread only.
 */
@SuppressLint("ViewConstructor") // Never made from a layout file.
class AppView(context: Context, val packageName: String, first: String?, private val dpi: Int, private val onChange: (Is) -> Unit) : SurfaceView(context) {
    sealed interface Is {
        data object Starting : Is
        data object There : Is

        /** Not there: [ended] when it was, and [why] in words for a log. */
        data class Gone(val why: String) : Is
    }

    private var state = LaunchState()
    private val session = LaunchSession.open(context, AppLauncher.appKey(packageName), packageName, ::send, onHelperDied = {
        send(LaunchEvent.HelperDied)
        onChange(Is.Gone("its helper died"))
    }, onDestinationLost = { onChange(Is.Gone("it wouldn't open the place")) })

    /** The last one asked for: it is opened again if the app has to be started again. */
    @Volatile private var uri = first
    private var number = 0
    private var downAt = 0L

    init {
        // Kept while it isn't seen, or the app would have to start drawing all over again.
        setSurfaceLifecycle(SURFACE_LIFECYCLE_FOLLOWS_ATTACHMENT)
        holder.addCallback(object : SurfaceHolder.Callback {
            private var isStarted = false

            override fun surfaceCreated(holder: SurfaceHolder) = Unit

            override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
                val picture = Picture(own(holder.surface), width, height)
                if (isStarted) return session.surfaceResized(picture, dpi)
                isStarted = true
                send(LaunchEvent.SurfaceShown)
                number = state.surface
                onChange(Is.Starting)
                session.surfaceAvailable(
                    LaunchEvent.SurfaceAvailable(number, resumeAfterDrive = true, audioOnly = false), picture, dpi,
                    start = { helper, given ->
                        // Nobody types in a car: what is said goes there, and a keyboard would hide the map.
                        helper.keyboardInCar(false)
                        helper.start(given.surface, given.width, given.height, dpi, packageName, uri)
                    },
                    onStarted = { isStarted ->
                        onChange(if (isStarted) Is.There else Is.Gone("it didn't start: ${state.failure}"))
                    },
                )
            }

            override fun surfaceDestroyed(holder: SurfaceHolder) {
                send(LaunchEvent.SurfaceDestroyed)
            }
        })
    }

    /** The session lets go of what it is given, once the helper has it. The view's own has to stay. */
    private fun own(surface: Surface): Surface {
        val parcel = Parcel.obtain()
        try {
            surface.writeToParcel(parcel, 0)
            parcel.setDataPosition(0)
            return Surface.CREATOR.createFromParcel(parcel)
        } finally {
            parcel.recycle()
        }
    }

    /** The session asks this from its own thread too. */
    @Synchronized
    private fun send(event: LaunchEvent): List<LaunchEffect> {
        val (next, effects) = state.on(event)
        state = next
        return effects
    }

    fun open(uri: String) {
        this.uri = uri
        if (state.started) session.view(uri)
    }

    fun back() {
        val now = SystemClock.uptimeMillis()
        session.key(now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_BACK)
        session.key(now, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_BACK)
    }

    /** For good: the app leaves its display, and [andApp] ends too, as if it was swiped away. */
    fun close(andApp: Boolean) {
        if (andApp) session.endApp()
        send(LaunchEvent.Disposed)
        session.release()
    }

    /** One finger, passed on as it comes. */
    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (event.actionMasked == MotionEvent.ACTION_DOWN) downAt = event.eventTime
        val action = event.actionMasked
        if (action == MotionEvent.ACTION_DOWN || action == MotionEvent.ACTION_MOVE || action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
            session.touch(downAt, event.eventTime, action, event.x, event.y, 0)
        }
        return true
    }
}
