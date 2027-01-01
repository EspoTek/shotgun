package net.prototux.aare.auto

import aap_protobuf.service.inputsource.message.PointerActionOuterClass.PointerAction
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.media.MediaCodec
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.MotionEvent
import android.view.PixelCopy
import android.view.Surface
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.widget.FrameLayout
import net.prototux.aare.aap.PhoneIdentity
import net.prototux.aare.aap.SocketTransport
import net.prototux.aare.aap.headunit.HeadUnit
import java.io.IOException
import java.net.Socket
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * The car version of a map, in a view. Google's Android Auto draws it, on this same phone, for a car that this plays ([HeadUnit]). [Launcher] chooses the map. Its own strip of buttons is there too, below the map, and cut off.
 * Its pictures go to the display next to the window and not through it, or everything around the map would be drawn again thirty times a second.
 * Main thread only.
 */
@SuppressLint("ViewConstructor") // Never made from a layout file.
class AutoView(
    context: Context,
    /** As wide as it ever gets. */
    widest: Int,
    private val isNight: Boolean,
    private val onChange: (Is) -> Unit,
) : FrameLayout(context) {
    sealed interface Is {
        /** There, and black for [BLACK_LOOKS] looks in a row. Android Auto does that at times, and why isn't known: seen twice in some forty tries (2026-12-28). It takes another to get it back. */
        data object Black : Is

        /** Not there, or no longer, and [why] in words for a log. Never after [close]. */
        data class Gone(val why: String) : Is
    }

    private val main = Handler(Looper.getMainLooper())
    private val scope = MainScope()
    @Volatile private var car: HeadUnit? = null
    @Volatile private var picture: Picture? = null
    @Volatile private var isSeen = false
    @Volatile private var isClosed = false
    private val ready = CompletableDeferred<Unit>()
    private val isThere get() = ready.isCompleted

    /** Where to, until the map is on its way there. */
    private var next: Intent? = null
    private var toldAt = 0L
    private var thereAt = 0L

    /** When the driver last touched it. */
    private var touchedAt = 0L

    /** Waits for the button that sets off, to press it. */
    private var settingOff: Job? = null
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
        Launcher(this, dpi, ::send).select(app)
        if (isClosed) throw IOException("Android Auto has closed.")
        selected = app
        thereAt = SystemClock.elapsedRealtime()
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

    /** All of what comes, of which the map is in the middle. The rest is outside this view. */
    private val screen = SurfaceView(context).apply {
        // Not with its visibility: the map would start again each time the page needs the room.
        setSurfaceLifecycle(SurfaceView.SURFACE_LIFECYCLE_FOLLOWS_ATTACHMENT)
        holder.addCallback(object : SurfaceHolder.Callback {
            override fun surfaceCreated(holder: SurfaceHolder) {
                val (width, height) = this@AutoView.width to this@AutoView.height
                thread(name = "auto") {
                    // One after the other: Android Auto takes one car at a time, and is switched off after each.
                    synchronized(one) { drive(holder.surface, width, height) }
                }
            }

            override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) = Unit

            // Android Auto takes a moment to leave, and pictures still come.
            override fun surfaceDestroyed(holder: SurfaceHolder) {
                picture?.stop()
            }
        })
    }

    init {
        addView(screen, LayoutParams(HeadUnit.WIDTH, HeadUnit.HEIGHT))
        scope.launch { watch() }
    }

    override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
        val (x, y) = (HeadUnit.WIDTH - width) / 2 to (HeadUnit.HEIGHT - height - strip) / 2
        screen.layout(-x, -y, HeadUnit.WIDTH - x, HeadUnit.HEIGHT - y)
    }

    override fun onVisibilityAggregated(isVisible: Boolean) {
        super.onVisibilityAggregated(isVisible)
        isSeen = isVisible
    }

    override fun onSizeChanged(width: Int, height: Int, oldWidth: Int, oldHeight: Int) {
        if (oldWidth != 0) send { resize(width) }
    }

    /** Copies the last picture into [into], all of it, made to fit. False when there is none. */
    internal suspend fun copy(into: Bitmap): Boolean {
        if (!screen.holder.surface.isValid) return false
        val copied = CompletableDeferred<Int>()
        PixelCopy.request(screen, into, copied::complete, main)
        return copied.await() == PixelCopy.SUCCESS
    }

    /** Puts what is seen of the last picture in [pixels], one for each of this view's, by way of [all], which has room for all of it. False when there is none. */
    internal suspend fun look(all: Bitmap, pixels: IntArray, width: Int, height: Int): Boolean {
        if (!copy(all)) return false
        all.getPixels(pixels, 0, width, (all.width - width) / 2, (all.height - height - strip) / 2, width, height)
        return true
    }

    private suspend fun pixels(width: Int, height: Int): IntArray? {
        val small = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        return if (copy(small)) IntArray(width * height).also { small.getPixels(it, 0, width, 0, 0, width, height) } else null
    }

    /** Until there is a map, and then for one that goes black. */
    private suspend fun watch() {
        while (!hasMap()) delay(100)
        thereAt = SystemClock.elapsedRealtime()
        ready.complete(Unit)
        tell()
        while (looksBlack < BLACK_LOOKS) {
            delay(LOOK_MS)
            looksBlack = if (isShown && isBlack()) looksBlack + 1 else 0
        }
        onChange(Is.Black)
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
        }
    }

    private fun drive(socket: Socket, identity: PhoneIdentity, surface: Surface, width: Int, height: Int) {
        val unit = HeadUnit(SocketTransport(socket), identity, width, height + strip, dpi, object : HeadUnit.Listener {
            override fun started() {
                picture?.close()
                if (surface.isValid) picture = Picture(surface, { isSeen }) { car?.close(it) }
            }

            override fun navigates(isOn: Boolean) {
                Log.i(TAG, "The map ${if (isOn) "shows the way" else "waits"}")
                main.post { heard(isOn) }
            }

            override fun resized() {
                main.post(::again)
            }

            override fun video(data: ByteArray, offset: Int, length: Int, isConfig: Boolean) {
                picture?.take(data, offset, length, isConfig)
            }

            override fun closed(why: String) {
                Log.i(TAG, "Closed: $why")
                gone(why)
            }
        })
        unit.night(isNight)
        car = unit
        if (isClosed) unit.close("nobody wants it any more")
        try {
            unit.run()
        } catch (e: MediaCodec.CodecException) {
            unit.close("its picture can't be shown: $e")
        } finally {
            car = null
            picture?.close()
            picture = null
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
        if (!isClosed && isThere && touchedAt < thereAt && SystemClock.elapsedRealtime() - thereAt < COMES_UP_MS) tell()
    }

    /** Waze sends no navigation status when idle. Wait for a picture beyond the small startup logo. */
    private suspend fun hasMap(): Boolean {
        // The picture includes the black margins and the taskbar. Sample only the centre of the map.
        val all = pixels(32, 18) ?: return false
        return (0 until 64).count { all[(4 + it / 8) * 32 + 12 + it % 8] and 0xffffff != 0 } > 40
    }

    /** Not dark, as at night: nothing at all. */
    private suspend fun isBlack() = pixels(24, 14)?.all { maxOf(Color.red(it), Color.green(it), Color.blue(it)) < 6 } == true

    private fun tell() {
        toldAt = SystemClock.elapsedRealtime()
        val next = next ?: return
        context.applicationContext.startActivity(next)
        settingOff?.cancel()
        settingOff = scope.launch { setOff() }
    }

    /**
     * Google Maps shows the place first, with a button, and waits. Whoever said where to go has decided that already (the owner, 2027-01-01), so it is pressed for them, as soon as it holds still.
     * Not once they touch the map themselves: then they are looking at something there. Where it isn't found Google Maps sets off by itself all the same, only later.
     */
    private suspend fun setOff() {
        val all = Bitmap.createBitmap(HeadUnit.WIDTH, HeadUnit.HEIGHT, Bitmap.Config.ARGB_8888)
        var before: Pair<Int, Int>? = null
        while (next != null && touchedAt < toldAt && SystemClock.elapsedRealtime() - toldAt < SETS_OFF_MS) {
            delay(START_LOOK_MS)
            val (width, height) = width to height
            val pixels = IntArray(width * height)
            val start = if (look(all, pixels, width, height)) withContext(Dispatchers.Default) { locateStart(pixels, width, dpi) } else null
            val isStill = start != null && before?.let { (x, y) -> abs(start.first - x) + abs(start.second - y) < STILL } == true
            if (!isStill || next == null || touchedAt >= toldAt) {
                before = start
                continue
            }
            val (x, y) = start!!
            Log.i(TAG, "Sets off, ${SystemClock.elapsedRealtime() - toldAt} ms after it was told where to")
            send {
                touch(PointerAction.ACTION_DOWN, x, y)
                touch(PointerAction.ACTION_UP, x, y)
            }
            before = null
            delay(PRESSED_MS)
        }
    }

    /** With another size the map forgets where it was to go, unless it is on its way. Later than this the driver has turned the place down. */
    private fun again() {
        if (!isClosed && isThere && SystemClock.elapsedRealtime() - toldAt < SETS_OFF_MS) tell()
    }

    private fun gone(why: String) {
        main.post { if (!isClosed) onChange(Is.Gone(why)) }
    }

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
        scope.cancel()
        send {
            leave()
            // It answers, and that ends it. When it doesn't, this does.
            Thread.sleep(LEAVE_MS)
            close("it didn't answer")
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        touchedAt = SystemClock.elapsedRealtime()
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
        const val START_LOOK_MS = 150L

        /** In pixels, both ways together. The card it is on slides in. */
        const val STILL = 4

        /** It says that it is on its way within this, or it didn't take the touch. */
        const val PRESSED_MS = 1_500L
    }
}
