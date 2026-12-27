package net.prototux.aare.auto

import aap_protobuf.service.inputsource.message.PointerActionOuterClass.PointerAction
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Matrix
import android.graphics.SurfaceTexture
import android.media.MediaCodec
import android.net.Uri
import android.os.Handler
import android.os.Looper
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

/**
 * The car version of a map, in a view. Google's Android Auto draws it, on this same phone, for a car that this plays ([HeadUnit]). Which map that is, Android Auto
 * knows: the one that was last given a place. Its own strip of buttons is there too, below the map, and cut off.
 * Main thread only.
 */
@SuppressLint("ViewConstructor") // Never made from a layout file.
class AutoView(
    context: Context,
    /** As wide as it ever gets. */
    widest: Int,
    private val isNight: Boolean,
    /** A finger on a map that is too small to be used: Google Maps takes none before it is [ROOMY_DP] wide. */
    private val onGrow: () -> Unit,
    private val onChange: (Is) -> Unit,
) : TextureView(context) {
    sealed interface Is {
        data object There : Is

        /** Not there, or no longer, and [why] in words for a log. Never after [close]. */
        data class Gone(val why: String) : Is
    }

    private val main = Handler(Looper.getMainLooper())
    @Volatile private var car: HeadUnit? = null
    @Volatile private var isClosed = false
    private var isThere = false

    /** Where to, before there is a map to tell it to. */
    private var next: Intent? = null

    /** As large as the car's own, or as small as it takes for the map to be usable when it is at its widest. */
    private val dpi = minOf(context.resources.displayMetrics.densityDpi, widest * 160 / ROOMY_DP)
    private val strip = STRIP_DP * dpi / 160
    private val isRoomy get() = width * 160 / dpi >= ROOMY_DP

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
            override fun onSurfaceTextureUpdated(texture: SurfaceTexture) = Unit
        }
    }

    private fun drive(surface: Surface, width: Int, height: Int) {
        try {
            if (isClosed) return
            val identity = headUnitIdentity(context)
            Auto(context).use { auto -> drive(auto.connect(), identity, surface, width, height) }
        } catch (e: IOException) {
            Log.w(TAG, "No Android Auto", e)
            gone(e.toString())
        } finally {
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
                main.post(::there)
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

    /** The map speaks for the first time. It would have lost what it was told before. */
    private fun there() {
        if (isThere) return
        isThere = true
        next?.let(context.applicationContext::startActivity)
        onChange(Is.There)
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
    fun open(app: String, link: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (isThere) context.applicationContext.startActivity(intent) else next = intent
    }

    fun night(isNight: Boolean) = send { night(isNight) }
    fun back() = send { press(HeadUnit.KEY_BACK) }

    /** For good. */
    fun close() {
        isClosed = true
        send {
            leave()
            // It answers, and that ends it. When it doesn't, this does.
            Thread.sleep(LEAVE_MS)
            close("it didn't answer")
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!isRoomy) {
            if (event.actionMasked == MotionEvent.ACTION_UP) onGrow()
            return true
        }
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
    }
}
