package net.prototux.aare.auto

import kotlin.math.hypot
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** With the button as it came from Google Maps, cut out of its surroundings: start/, 2027-01-01, from a Pixel 5. In each its middle is at 62, 39. */
class LocateStartTest {
    /** A picture of the map, all in one grey, with what is drawn on it. */
    private class Picture(val width: Int = 480, val height: Int = 480, draw: Picture.() -> Unit) {
        val pixels = IntArray(width * height) { 0xf0f2f5 }

        init { draw() }

        val start get() = locateStart(pixels, width, dpi = 158)

        fun fill(colour: Int, left: Int, top: Int, width: Int, height: Int, where: (Int, Int) -> Boolean = { _, _ -> true }) {
            for (y in 0 until height) for (x in 0 until width) if (where(x, y)) pixels[(top + y) * this.width + left + x] = colour
        }

        /** As much of it as there is room for. */
        fun button(name: String, left: Int, top: Int) {
            val cut = javaClass.getResourceAsStream("/start/$name.ppm")!!.use { it.readBytes() }
            val from = cut.size - WIDE * HIGH * 3
            fun byte(at: Int) = cut[from + at].toInt() and 0xff
            for (y in 0 until minOf(HIGH, height - top)) for (x in 0 until WIDE) {
                val at = (y * WIDE + x) * 3
                pixels[(top + y) * width + left + x] = (byte(at) shl 16) or (byte(at + 1) shl 8) or byte(at + 2)
            }
        }
    }

    @Test
    fun `finds it by day and by night, however full it is, and wherever`() {
        for (name in listOf("day", "day-half-full", "night", "night-wide")) for ((left, top) in listOf(72 to 324, 71 to 381, 200 to 11)) {
            val (x, y) = Picture { button(name, left, top) }.start!!
            assertEquals("$name at $left, $top", left + 62.0, x.toDouble(), 4.0)
            assertEquals("$name at $left, $top", top + 39.0, y.toDouble(), 4.0)
        }
        assertEquals(600.0, Picture(width = 800) { button("night-wide", 538, 364) }.start!!.first.toDouble(), 4.0)
    }

    @Test
    fun `takes nothing else for it`() {
        assertNull(Picture {}.start)
        // The sign that says where to turn has nearly the same colour, and so has water at night.
        assertNull(Picture { fill(0x007b8d, 10, 10, 460, 90) }.start)
        assertNull(Picture { fill(0x007b8d, 100, 200, 99, 200) }.start)
        assertNull(Picture { fill(0x64bed0, 200, 0, 12, 480) }.start)
        assertNull(Picture { fill(0x007b8d, 200, 200, 58, 58) { x, y -> hypot(x - 29.0, y - 29.0) < 29 } }.start)
        // Half of it, while its card slides in.
        assertNull(Picture { button("day", 72, 440) }.start)
    }

    private companion object {
        const val WIDE = 124
        const val HIGH = 78
    }
}
