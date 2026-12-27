package com.espotek.shotgun.car

import com.espotek.shotgun.live.Asked
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.phone.Settings.OverMap
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CarScreenTest {
    private val note = Asked(Kind.NOTE, "Note")

    @Test
    fun `without the driver, what they were saying or asked is dropped, and what is being done isn't`() {
        // A first command has no question. The microphone is closed by then, and the recogniser still at work on half a sentence.
        assertTrue(needsDriver(Voice(Phase.LISTENING, heard = "take a note buy milk and")))
        assertTrue(needsDriver(Voice(Phase.LISTENING, prompt = "What's the note?", command = note)))
        assertTrue(needsDriver(Voice(Phase.SPEAKING, prompt = "What's the note?", command = note)))
        for (phase in listOf(Phase.IDLE, Phase.WORKING, Phase.SPEAKING, Phase.DONE, Phase.FAILED)) assertFalse("$phase", needsDriver(Voice(phase, text = "Saved: buy milk", command = note)))
    }

    @Test
    fun `the page has the whole screen unless the map is up`() {
        for (isTalking in listOf(true, false)) for (how in OverMap.entries) assertEquals(Seen(page = true, bar = false), seen(isMapSeen = false, isTalking, how))
    }

    @Test
    fun `over the map it is answered as the owner chose, and then the map is there again`() {
        assertEquals(Seen(page = false, bar = true), seen(isMapSeen = true, isTalking = true, OverMap.BAR))
        assertEquals(Seen(page = true, bar = false), seen(isMapSeen = true, isTalking = true, OverMap.FULL))
        for (how in OverMap.entries) assertEquals(Seen(page = false, bar = false), seen(isMapSeen = true, isTalking = false, how))
    }
}
