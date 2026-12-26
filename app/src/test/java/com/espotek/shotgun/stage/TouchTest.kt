package com.espotek.shotgun.stage

import com.espotek.shotgun.CantDo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class TouchTest {
    private val send = "WhatsApp to Mum: I'm late. Send it?"
    private val touch = Touch()

    /** Comes down at [at], and up again [held] ms later. The page hears of it after that. */
    private fun tap(at: Long, held: Long, prompt: String? = null) {
        touch.felt(isNew = true, prompt, at)
        touch.felt(isNew = false, prompt, at + held)
    }

    private fun isRefused(name: String, prompt: String? = null, now: Long) {
        assertEquals("That only works when you tap it.", assertThrows(CantDo::class.java) { touch.allows(name, prompt, now) }.message)
    }

    @Test
    fun `nothing is said, sent or listened to by itself`() {
        for (name in listOf("listen", "say", "answer")) isRefused(name, send, now = 5_000)
        tap(at = 10_000, held = 80)
        for (name in listOf("listen", "say", "answer")) isRefused(name, now = 60_000)
    }

    @Test
    fun `the rest a page may do whenever it likes`() {
        for (name in listOf("finish", "cancel", "theme", "media", "stopAlarm", "leave", "settings", "nonsense")) assertTrue(name, touch.allows(name, null, 5_000))
    }

    @Test
    fun `a tap gets through, short or long, on a quick page or a slow one`() {
        var now = 0L
        // The car's are always 40 ms: see Finger. On the phone they are as long as they are.
        for (held in listOf(40L, 90, 600, 5_000, 30_000)) for (late in listOf(5L, 100, 3_000, 9_900)) for (name in listOf("listen", "say", "answer")) {
            now += 100_000
            tap(now, held, prompt = send)
            assertTrue("$name after $held and $late ms", touch.allows(name, send, now + held + late))
        }
    }

    @Test
    fun `a page that acts as the finger comes down is heard too`() {
        touch.felt(isNew = true, null, 1_000)
        assertTrue(touch.allows("listen", null, 1_010))
    }

    @Test
    fun `an answer is to the question that was tapped`() {
        tap(at = 1_000, held = 80)
        // The same tap that asked for the message can't agree to it.
        assertTrue(touch.allows("say", null, 1_100))
        assertFalse(touch.allows("answer", send, 2_500))
        tap(at = 4_000, held = 80, prompt = send)
        assertTrue(touch.allows("answer", send, 4_100))
        // They said it as well, and it goes on already.
        assertFalse(touch.allows("answer", null, 4_100))
        assertFalse(touch.allows("answer", "Who to?", 4_100))
    }
}
