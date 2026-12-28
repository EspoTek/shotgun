package net.prototux.aare.auto

import aap_protobuf.service.inputsource.message.PointerActionOuterClass.PointerAction
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.SurfaceTexture
import android.media.MediaCodec
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.MotionEvent
import android.view.Surface
import android.view.TextureView
import net.prototux.aare.aap.PhoneIdentity
import net.prototux.aare.aap.SocketTransport
import net.prototux.aare.aap.headunit.HeadUnit
import java.io.IOException
import java.net.Socket
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/**
 * The car version of a map, in a view. Google's Android Auto draws it, on this same phone, for a car that this plays ([HeadUnit]). [Launcher] chooses the map. Its own strip of buttons is there too, below the map, and cut off.
 * Main thread only.
 */
@SuppressLint("ViewConstructor") // Never made from a layout file.
class AutoView(
    context: Context,
    /** As wide as it ever gets. */
    widest: Int,
    private val isNight: Boolean,
    private val onChange: (Is) -> Unit,
) : TextureView(context) {
    sealed interface Is {
        /** There, and black for [BLACK_LOOKS] looks in a row. Android Auto does that at times, and why isn't known: seen twice in some forty tries (2026-12-28). It takes another to get it back. */
        data object Black : Is

        /** Not there, or no longer, and [why] in words for a log. Never after [close]. */
        data class Gone(val why: String) : Is
    }

    private val main = Handler(Looper.getMainLooper())
    @Volatile private var car: HeadUnit? = null
    @Volatile private var isClosed = false
    private val ready = CompletableDeferred<Unit>()
    private val isThere get() = ready.isCompleted

    /** Where to, until the map is on its way there. */
    private var next: Intent? = null
    private var toldAt = 0L
    private var thereAt = 0L
    private var isTouched = false
    private var looksBlack = 0

    var selected: String? = null
        private set
    private var active = false
    @Volatile private var auto: Auto? = null

    suspend fun select(app: String) {
        ready.await()
        if (isClosed) throw IOException("Android Auto has closed.")
        if (selected == app) return
        selected = null
        next = null
        Launcher(this, dpi, strip, ::send).select(app)
        if (isClosed) throw IOException("Android Auto has closed.")
        selected = app
        thereAt = SystemClock.elapsedRealtime()
        isTouched = false
    }

    private suspend fun <T> ask(action: (IAuto) -> T) = withContext(Dispatchers.IO) {
        (auto ?: throw IOException("Android Auto has closed.")).ask(action)
    }

    suspend fun searchWaze(query: String) = ask { it.searchWaze(query) }.toList()

    suspend fun stopWaze() {
        if (!active || selected != WAZE_PACKAGE) return
        ask { it.stopWaze() }
        waitForRoute(false)
    }

    suspend fun goWaze(destination: String) {
        ask { it.goWaze(destination) }
        waitForRoute(true)
    }

    private suspend fun waitForRoute(expected: Boolean) {
        val until = SystemClock.elapsedRealtime() + 8_000
        while (active != expected && !isClosed && SystemClock.elapsedRealtime() < until) delay(100)
        if (isClosed) throw IOException("Android Auto has closed.")
        if (active != expected) throw IOException(if (expected) "Waze didn't start directions." else "Waze didn't stop directions.")
    }

    /** What it was told, and hasn't set off for. */
    val pending get() = next

    /** As large as the car's own, or as small as it takes for Google Maps to have all of its buttons when it is at its widest: that is from [ROOMY_DP] on. */
    private val dpi = minOf(context.resources.displayMetrics.densityDpi, widest * 160 / ROOMY_DP)
    private val strip = STRIP_DP * dpi / 160

    /** The main thread may not write to a socket. */
    private val sending = ThreadPoolExecutor(1, 1, 5, TimeUnit.SECONDS, LinkedBlockingQueue()).apply { allowCoreThreadTimeOut(true) }

    init {
        surfaceTextureListener = object : SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(texture: SurfaceTexture, width: Int, height: Int) {
                thread(name = "auto") {
                    // One after the other: Android Auto takes one car at a time, and is switched off after each.
                    synchronized(one) { drive(Surface(texture), width, height) }
                    texture.release()
                }
            }

            override fun onSurfaceTextureSizeChanged(texture: SurfaceTexture, width: Int, height: Int) {
                send { resize(width) }
                place()
            }

            // Pictures may still be on their way to it: it is let go once there are no more.
            override fun onSurfaceTextureDestroyed(texture: SurfaceTexture) = false
            override fun onSurfaceTextureUpdated(texture: SurfaceTexture) {
                if (!isClosed && !isThere && hasMap()) {
                    ready.complete(Unit)
                    thereAt = SystemClock.elapsedRealtime()
                    tell()
                    main.postDelayed(look, LOOK_MS)
                }
            }
        }
    }

    private fun drive(surface: Surface, width: Int, height: Int) {
        try {
            if (isClosed) return
            val identity = headUnitIdentity(context)
            Auto(context).use { connected ->
                auto = connected
                drive(connected.connect(), identity, surface, width, height)
            }
        } catch (e: IOException) {
            Log.w(TAG, "No Android Auto", e)
            gone(e.toString())
        } finally {
            auto = null
            surface.release()
        }
    }

    private fun drive(socket: Socket, identity: PhoneIdentity, surface: Surface, width: Int, height: Int) {
        var picture: Picture? = null
        val unit = HeadUnit(SocketTransport(socket), identity, width, height + strip, dpi, object : HeadUnit.Listener {
            override fun started() {
                picture?.close()
                picture = Picture(surface) { car?.close(it) }
            }

            override fun navigates(isOn: Boolean) {
                Log.i(TAG, "The map ${if (isOn) "shows the way" else "waits"}")
                main.post { heard(isOn) }
            }

            override fun resized() {
                main.post(::again)
            }

            override fun video(data: ByteArray, offset: Int, length: Int, isConfig: Boolean) = picture!!.take(data, offset, length, isConfig)

            override fun closed(why: String) {
                Log.i(TAG, "Closed: $why")
                gone(why)
            }
        })
        unit.night(isNight)
        main.post(::place)
        car = unit
        if (isClosed) unit.close("nobody wants it any more")
        try {
            unit.run()
        } catch (e: MediaCodec.CodecException) {
            unit.close("its picture can't be shown: $e")
        } finally {
            car = null
            picture?.close()
        }
    }

    /** The map says whether it is on its way. */
    private fun heard(isOn: Boolean) {
        if (isClosed) return
        active = isOn
        if (isOn) next = null
    }

    /**
     * The map app says something else of itself on the phone. When it has only just come up, that is its car side being ready at last: what it was told
     * before is lost at times, up to a second and a half before. Told twice it shows the same place.
     */
    fun appChanged() {
        if (!isClosed && isThere && !isTouched && SystemClock.elapsedRealtime() - thereAt < COMES_UP_MS) tell()
    }

    private val look = object : Runnable {
        override fun run() {
            if (isClosed) return
            looksBlack = if (isShown && isBlack()) looksBlack + 1 else 0
            if (looksBlack == BLACK_LOOKS) return onChange(Is.Black)
            main.postDelayed(this, LOOK_MS)
        }
    }

    /** Waze sends no navigation status when idle. Wait for a picture beyond the small startup logo. */
    private fun hasMap(): Boolean {
        // The texture includes the black margins and the taskbar. Sample only the centre of the map.
        val small = getBitmap(32, 18) ?: return false
        val count = (0 until 64).count { small.getPixel(12 + it % 8, 4 + it / 8) and 0xffffff != 0 }
        small.recycle()
        return count > 40
    }

    /** Not dark, as at night: nothing at all. */
    private fun isBlack(): Boolean {
        val small = getBitmap(24, 14) ?: return false
        val pixels = IntArray(small.width * small.height).also { small.getPixels(it, 0, small.width, 0, 0, small.width, small.height) }
        small.recycle()
        return pixels.all { maxOf(Color.red(it), Color.green(it), Color.blue(it)) < 6 }
    }

    private fun tell() {
        toldAt = SystemClock.elapsedRealtime()
        next?.let(context.applicationContext::startActivity)
    }

    /** With another size the map forgets where it was to go, unless it is on its way. Later than this the driver has turned the place down. */
    private fun again() {
        if (!isClosed && isThere && SystemClock.elapsedRealtime() - toldAt < SETS_OFF_MS) tell()
    }

    private fun gone(why: String) {
        main.post { if (!isClosed) onChange(Is.Gone(why)) }
    }

    /** The whole of what comes is stretched over this view: back to its own size, and to where the map is in it. */
    private fun place() = setTransform(Matrix().apply {
        setScale(HeadUnit.WIDTH / width.toFloat(), HeadUnit.HEIGHT / height.toFloat())
        postTranslate(-(HeadUnit.WIDTH - width) / 2f, -(HeadUnit.HEIGHT - height - strip) / 2f)
    })

    private fun send(what: HeadUnit.() -> Unit) {
        car?.let { sending.execute { it.what() } }
    }

    /** [app] takes [link] on the phone, locked or not, and shows it here. */
    fun open(app: String, link: String) = open(Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))

    fun open(intent: Intent) {
        next = intent
        if (isThere) tell()
    }

    fun night(isNight: Boolean) = send { night(isNight) }
    fun back() = send { press(HeadUnit.KEY_BACK) }

    /** For good. */
    fun close() {
        isClosed = true
        ready.complete(Unit)
        main.removeCallbacks(look)
        send {
            leave()
            // It answers, and that ends it. When it doesn't, this does.
            Thread.sleep(LEAVE_MS)
            close("it didn't answer")
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        isTouched = true
        val action = when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> PointerAction.ACTION_DOWN
            MotionEvent.ACTION_MOVE -> PointerAction.ACTION_MOVED
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> PointerAction.ACTION_UP
            else -> return true
        }
        val x = event.x.toInt().coerceIn(0, width - 1)
        val y = event.y.toInt().coerceIn(0, height - 1)
        send { touch(action, x, y) }
        return true
    }

    private companion object {
        const val TAG = "AutoView"
        val one = Any()

        /** How high Android Auto's own strip is. */
        const val STRIP_DP = 80
        const val ROOMY_DP = 808
        const val LEAVE_MS = 1_000L

        const val COMES_UP_MS = 6_000L
        const val LOOK_MS = 2_000L
        const val BLACK_LOOKS = 3

        /** It shows the place for 14 seconds and then sets off by itself. */
        const val SETS_OFF_MS = 20_000L
    }
}
