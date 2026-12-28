package net.prototux.aare.auto

import aap_protobuf.service.inputsource.message.PointerActionOuterClass.PointerAction
import android.graphics.Bitmap
import android.os.SystemClock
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
    private val view: AutoView,
    dpi: Int,
    private val strip: Int,
    private val send: (HeadUnit.() -> Unit) -> Unit,
) {
    private val size = 80 * dpi / 160
    private val width = view.width
    private val height = view.height
    private val frame = Bitmap.createBitmap(HeadUnit.WIDTH, HeadUnit.HEIGHT, Bitmap.Config.ARGB_8888)
    private val pixels = IntArray(width * height)

    /** The launcher is a grid on #121212. Don't scroll over a map or tap while the window resizes. */
    private suspend fun onLauncher(): Boolean {
        if (view.width != width || view.height != height) throw IOException("The map changed size.")
        if (!view.copy(frame)) throw IOException("The map is gone.")
        frame.getPixels(pixels, 0, width, (frame.width - width) / 2, (frame.height - height - strip) / 2, width, height)
        val samples = pixels.indices step 37
        return samples.count { val c = pixels[it]; maxOf(red(c), green(c), blue(c)) < 24 } > samples.count() / 2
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

/**
 * Where [icon] is, by its middle. Compares a grid of colours, allowing for compression and rounding: on every second pixel first, stopping as soon as a place is too far off, and then
 * right round the best one. A pixel beside it the same icon can look half as much like itself.
 */
internal fun locateIcon(image: IntArray, width: Int, icon: IntArray, size: Int): Pair<Int, Int>? {
    val step = size / 12
    val samples = (step / 2 until size step step).flatMap { y ->
        (step / 2 until size step step).map { x -> x to y }
    }.filter { (x, y) -> alpha(icon[y * size + x]) > 240 }
    if (samples.isEmpty()) return null
    val right = width - size
    val bottom = image.size / width - size
    // Pixel 5, Android Auto 18.2, by channel: the two real icons are 4 to 11 off, and up to 20 a pixel beside. The closest other icon is 35 off.
    var best = samples.size * 3 * 28
    var found: Pair<Int, Int>? = null

    fun compare(x: Int, y: Int) {
        var score = 0
        for ((u, v) in samples) {
            val a = image[(y + v) * width + x + u]
            val b = icon[v * size + u]
            score += abs(red(a) - red(b)) + abs(green(a) - green(b)) + abs(blue(a) - blue(b))
            if (score >= best) return
        }
        best = score
        found = x to y
    }

    for (y in 0..bottom step 2) for (x in 0..right step 2) compare(x, y)
    val (left, top) = found ?: return null
    for (y in maxOf(0, top - 1)..minOf(bottom, top + 1)) for (x in maxOf(0, left - 1)..minOf(right, left + 1)) compare(x, y)
    return found?.takeIf { best < samples.size * 3 * 19 }?.let { (x, y) -> x + size / 2 to y + size / 2 }
}

private fun alpha(c: Int) = c ushr 24
private fun red(c: Int) = c shr 16 and 0xff
private fun green(c: Int) = c shr 8 and 0xff
private fun blue(c: Int) = c and 0xff
