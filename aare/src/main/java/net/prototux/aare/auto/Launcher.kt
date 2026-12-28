package net.prototux.aare.auto

import aap_protobuf.service.inputsource.message.PointerActionOuterClass.PointerAction
import android.graphics.Bitmap
import android.graphics.Color
import android.os.SystemClock
import android.view.TextureView
import androidx.core.graphics.drawable.toBitmap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import net.prototux.aare.aap.headunit.HeadUnit
import java.io.IOException
import kotlin.math.abs

/**
 * Android Auto remembers the last map even when the phone is navigating in a different one.
 * Its launcher is video, without accessibility nodes. Look for the installed application's
 * own icon, which Android Auto renders at 80 dp. Never assume a position or launcher order.
 */
internal class Launcher(
    private val view: TextureView,
    dpi: Int,
    private val strip: Int,
    private val send: (HeadUnit.() -> Unit) -> Unit,
) {
    private val size = 80 * dpi / 160
    private val width = view.width
    private val height = view.height
    private val frame = Bitmap.createBitmap(HeadUnit.WIDTH, HeadUnit.HEIGHT, Bitmap.Config.ARGB_8888)
    private val pixels = IntArray(width * height)

    /** The launcher is a grid on near-black. Don't scroll over a map or tap while the window resizes. */
    private fun onLauncher(): Boolean {
        if (!view.isAvailable || view.width != width || view.height != height) throw IOException("The map changed size.")
        view.getBitmap(frame)
        frame.getPixels(pixels, 0, width, (frame.width - width) / 2, (frame.height - height - strip) / 2, width, height)
        val samples = pixels.indices step 37
        return samples.count { pixels[it] and 0xf0f0f0 == 0 } > samples.count() / 2
    }

    suspend fun select(app: String) {
        val icon = view.context.packageManager.getApplicationIcon(app).toBitmap(size, size).pixels()
        var selected = false
        try {
            send { press(HeadUnit.KEY_HOME) }
            val until = SystemClock.elapsedRealtime() + SEARCH_MS
            var askedAt = SystemClock.elapsedRealtime()
            var thereAt: Long? = null
            // It is in the order of the alphabet.
            var down = app == WAZE_PACKAGE
            var scrolls = 0
            var previous: Pair<Int, Int>? = null
            while (SystemClock.elapsedRealtime() < until) {
                val now = SystemClock.elapsedRealtime()
                if (!onLauncher()) {
                    thereAt = null
                    previous = null
                    if (now - askedAt > ASK_AGAIN_MS) {
                        send { press(HeadUnit.KEY_HOME) }
                        askedAt = now
                    }
                    delay(150)
                    continue
                }
                val since = thereAt ?: now.also { thereAt = it }
                val point = withContext(Dispatchers.Default) { locateIcon(pixels, width, icon, size) }
                if (point == null) {
                    // The icons fade in, and on a hot phone that takes a while. To scroll before they are there is to scroll past the one that is looked for.
                    if (now - since < DRAWN_MS) delay(150) else {
                        scroll(down)
                        // Not from one end to the other in one go, either: it may have been missed on the way.
                        if (++scrolls % SWEEP == 0) down = !down
                    }
                } else if (point == previous) {
                    val (x, y) = point
                    send {
                        touch(PointerAction.ACTION_DOWN, x, y)
                        touch(PointerAction.ACTION_UP, x, y)
                    }
                    // A tap during a fling can just stop the scroll. Don't give the phone
                    // a destination until we see the grid give way to the map.
                    repeat(24) {
                        delay(125)
                        if (!onLauncher()) {
                            selected = true
                            return
                        }
                    }
                    throw IOException("Android Auto stayed on its launcher.")
                } else {
                    delay(160)
                }
                previous = point
            }
            throw IOException("Android Auto didn't show the requested map.")
        } finally {
            frame.recycle()
            if (!selected) send { press(HeadUnit.KEY_MAP) }
        }
    }

    private suspend fun scroll(down: Boolean) {
        val x = width / 2
        val start = height * (if (down) 8 else 2) / 10
        val end = height - start
        send { touch(PointerAction.ACTION_DOWN, x, start) }
        var y = start
        try {
            for (step in 1..12) {
                delay(16)
                y = start + (end - start) * step / 12
                val at = y
                send { touch(PointerAction.ACTION_MOVED, x, at) }
            }
            delay(70)
        } finally {
            send { touch(PointerAction.ACTION_UP, x, y) }
        }
        delay(400)
    }

    private companion object {
        const val SEARCH_MS = 14_000L
        const val ASK_AGAIN_MS = 3_000L
        const val DRAWN_MS = 1_200L
        const val SWEEP = 5
    }
}

private fun Bitmap.pixels() = IntArray(width * height).also { getPixels(it, 0, width, 0, 0, width, height) }

/** Compare a grid of colours, allowing for compression and rounding. Stop as soon as a candidate is too far off. */
internal fun locateIcon(image: IntArray, width: Int, icon: IntArray, size: Int): Pair<Int, Int>? {
    val step = size / 12
    val samples = (step / 2 until size step step).flatMap { y ->
        (step / 2 until size step step).map { x -> x to y }
    }.filter { (x, y) -> Color.alpha(icon[y * size + x]) > 240 }
    if (samples.isEmpty()) return null
    // Pixel 5, Android Auto 18.2: the two real icons scored 4 and 8 per channel.
    // The closest other icon scored 35. Only accept a close match.
    var best = samples.size * 3 * 19
    var found: Pair<Int, Int>? = null
    for (y in 0..image.size / width - size step 2) {
        column@ for (x in 0..width - size step 2) {
            var score = 0
            for ((u, v) in samples) {
                val a = image[(y + v) * width + x + u]
                val b = icon[v * size + u]
                score += abs(Color.red(a) - Color.red(b)) + abs(Color.green(a) - Color.green(b)) + abs(Color.blue(a) - Color.blue(b))
                if (score >= best) continue@column
            }
            best = score
            found = x + size / 2 to y + size / 2
        }
    }
    return found
}
