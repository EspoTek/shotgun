package net.prototux.aare.auto

import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class LocateIconTest {
    private val size = 79
    private val width = 480
    private val height = 480

    /** Coloured fields in a circle. */
    private fun icon(seed: Int): IntArray {
        val random = Random(seed)
        val fields = IntArray(5 * 5) { 0xff000000.toInt() or random.nextInt(0x1000000) }
        return IntArray(size * size) { i ->
            val (x, y) = i % size to i / size
            val (dx, dy) = x - size / 2 to y - size / 2
            if (dx * dx + dy * dy > size * size / 4) 0 else fields[y / 16 * 5 + x / 16]
        }
    }

    /** The launcher's own dark grey, with [icons] on it, each colour [off] by as much as the video does to it. */
    private fun launcher(off: Int, vararg icons: Triple<IntArray, Int, Int>): IntArray {
        val image = IntArray(width * height) { 0xff121212.toInt() }
        for ((icon, left, top) in icons) for (y in 0 until size) for (x in 0 until size) {
            val c = icon[y * size + x]
            if (c ushr 24 != 0) image[(top + y) * width + left + x] = 0xff000000.toInt() or listOf(16, 8, 0).sumOf { (((c shr it and 0xff) + off).coerceIn(0, 255)) shl it }
        }
        return image
    }

    @Test
    fun `finds the icon on an even and on an odd pixel`() {
        val wanted = icon(1)
        for ((left, top) in listOf(90 to 216, 89 to 217, 90 to 217, 401 to 401, 0 to 0)) {
            val image = launcher(11, Triple(icon(2), 300, 100), Triple(wanted, left, top))
            val (x, y) = locateIcon(image, width, wanted, size)!!
            // A pixel beside it may look just the same.
            assertEquals((left + size / 2).toDouble(), x.toDouble(), 1.0)
            assertEquals((top + size / 2).toDouble(), y.toDouble(), 1.0)
        }
    }

    @Test
    fun `takes no other icon for it, and nothing for one`() {
        assertNull(locateIcon(launcher(0, Triple(icon(2), 90, 216), Triple(icon(3), 300, 216)), width, icon(1), size))
        assertNull(locateIcon(launcher(0), width, icon(1), size))
    }
}
