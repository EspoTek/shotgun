package net.prototux.aare.video

import android.app.Presentation
import android.content.Context
import android.graphics.Color
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import net.prototux.aare.car.ProjectionLayout

/**
 * The car screen, rendered on the phone: a private virtual display that draws into the encoder's input
 * surface, and a window on it with the app's view. Touches from the head unit go straight into that window.
 * Main thread, but for [dispatchTouch] and [dispatchKey].
 */
class ProjectionDisplay(context: Context, width: Int, height: Int, densityDpi: Int, surface: Surface, content: (Context) -> View) {
    private val main = Handler(Looper.getMainLooper())
    private val display: VirtualDisplay = context.getSystemService(DisplayManager::class.java).createVirtualDisplay(
        "Shotgun car", width, height, densityDpi, surface,
        DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION or DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY,
    )
    private val window = Presentation(context, display.display)
    private val frame = FrameLayout(window.context).apply { setBackgroundColor(Color.BLACK) }
    private var isReleased = false

    init {
        frame.addView(content(window.context))
        window.setContentView(frame)
        window.window!!.run {
            // With the focus here, the keyboard of whoever holds the phone would type nowhere.
            addFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED)
            setWindowAnimations(0)
            setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
        }
    }

    fun show() = window.show()

    /** Keeps the app's view within what the car shows of the frame. */
    fun layOut(layout: ProjectionLayout) = frame.setPadding(layout.padLeft, layout.padTop, layout.padRight, layout.padBottom)

    /** Draws again, for a new buffer for the encoder. */
    fun invalidate() = window.window!!.decorView.invalidate()

    fun dispatchTouch(event: MotionEvent) {
        main.post {
            if (!isReleased) window.window!!.decorView.dispatchTouchEvent(event)
            event.recycle()
        }
    }

    fun dispatchKey(event: KeyEvent) {
        main.post { if (!isReleased) window.window!!.decorView.dispatchKeyEvent(event) }
    }

    fun release() {
        isReleased = true
        window.dismiss()
        // The app's view can be shown again, on the next display.
        frame.removeAllViews()
        display.release()
    }
}
