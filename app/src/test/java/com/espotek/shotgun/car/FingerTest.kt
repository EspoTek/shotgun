package com.espotek.shotgun.car

import android.view.MotionEvent.ACTION_CANCEL
import android.view.MotionEvent.ACTION_DOWN
import android.view.MotionEvent.ACTION_MOVE
import android.view.MotionEvent.ACTION_UP
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.hypot

class FingerTest {
    private val middle = Spot(352f, 240f)
    private val button = Spot(100f, 400f)

    /** What the page is touched with while [doing] and for a moment after it. */
    private fun touches(doing: suspend (Finger) -> Unit): List<Pair<Int, Spot>> {
        val felt = ArrayList<Pair<Int, Spot>>()
        runBlocking { Finger(this, slop = 8) { action, at -> felt += action to at }.also { doing(it) } }
        return felt
    }

    /** As the finger rests: longer than the drag is waited for. */
    private suspend fun rest() = delay(200)

    /** As the WebView has it: up again, without ever having gone further than a finger may slip. */
    private fun taps(felt: List<Pair<Int, Spot>>): List<Spot> {
        val taps = ArrayList<Spot>()
        var from: Spot? = null
        for ((action, at) in felt) when (action) {
            ACTION_DOWN -> from = at
            ACTION_MOVE -> if (from != null && hypot(at.x - from.x, at.y - from.y) > 8) from = null
            ACTION_UP -> from?.let(taps::add)
        }
        return taps
    }

    @Test
    fun `a tap is one where it was`() {
        assertEquals(listOf(ACTION_DOWN to button, ACTION_UP to button), touches { it.tap(100f, 400f) })
        assertEquals(listOf(button, middle), taps(touches { it.tap(100f, 400f); it.tap(352f, 240f) }))
    }

    @Test
    fun `a drag moves on from the last tap, or from the middle`() {
        assertEquals(
            listOf(ACTION_DOWN to middle, ACTION_MOVE to Spot(352f, 249f), ACTION_MOVE to Spot(352f, 252f), ACTION_UP to Spot(352f, 252f)),
            touches { it.drag(0f, -9f, middle); it.drag(0f, -3f, middle) },
        )
        assertEquals(ACTION_DOWN to button, touches { it.tap(100f, 400f); it.drag(-9f, 0f, middle) }[2])
    }

    @Test
    fun `a finger that rests after a drag and then moves a little touches nothing`() {
        val felt = touches {
            it.tap(100f, 400f)
            rest()
            it.drag(-30f, 0f, middle)
            rest()
            // Jitter: a long way in all, but never far from where it was.
            repeat(12) { i -> it.drag(if (i % 2 == 0) 3f else -3f, 1f - i % 3, middle) }
            rest()
            it.drag(0f, 5f, middle)
            it.fling()
        }
        assertEquals(listOf(button), taps(felt))
        assertEquals(listOf(ACTION_DOWN, ACTION_UP, ACTION_DOWN, ACTION_MOVE, ACTION_UP), felt.map { it.first })
    }

    @Test
    fun `a slow drag after a rest gets there all the same`() {
        val felt = touches {
            it.drag(0f, 10f, middle)
            rest()
            repeat(10) { _ -> it.drag(0f, 2f, middle) }
        }
        assertEquals(Spot(352f, 220f), felt.last().second)
        assertTrue(taps(felt).isEmpty())
    }

    @Test
    fun `a throw ends the drag at once, and a page that goes ends any`() {
        assertEquals(listOf(ACTION_DOWN, ACTION_MOVE, ACTION_UP), touches { it.drag(0f, 20f, middle); it.fling() }.map { it.first })
        assertEquals(listOf(ACTION_DOWN, ACTION_MOVE, ACTION_CANCEL), touches { it.drag(0f, 20f, middle); it.forget() }.map { it.first })
        assertEquals(ACTION_DOWN to middle, touches { it.tap(100f, 400f); it.forget(); it.drag(0f, 20f, middle) }[2])
    }
}
