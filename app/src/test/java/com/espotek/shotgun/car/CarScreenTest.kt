package com.espotek.shotgun.car

import com.espotek.shotgun.live.Asked
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.router.MapApp.GOOGLE_MAPS
import com.espotek.shotgun.router.MapApp.WAZE
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CarScreenTest {
    private val note = Asked(Kind.NOTE, "Note")

    @Test
    fun `a drive begins with a map, and a link that drops leaves it as it was`() {
        assertEquals(GOOGLE_MAPS, firstMap(isBack = false, left = null, running = null))
        assertEquals("directions that run on the phone", WAZE, firstMap(isBack = false, left = null, running = WAZE))
        assertEquals("the last drive's is over", GOOGLE_MAPS, firstMap(isBack = false, left = WAZE, running = null))
        assertEquals(WAZE, firstMap(isBack = true, left = WAZE, running = null))
        assertEquals("the one on the screen, whichever shows the way", WAZE, firstMap(isBack = true, left = WAZE, running = GOOGLE_MAPS))
        assertEquals("started on the phone meanwhile", GOOGLE_MAPS, firstMap(isBack = true, left = null, running = GOOGLE_MAPS))
        assertNull("closed by the driver", firstMap(isBack = true, left = null, running = null))
    }

    @Test
    fun `without the driver, what they were saying or asked is dropped, and what is being done isn't`() {
        // A first command has no question. The microphone is closed by then, and the recogniser still at work on half a sentence.
        assertTrue(needsDriver(Voice(Phase.LISTENING, heard = "take a note buy milk and")))
        assertTrue(needsDriver(Voice(Phase.LISTENING, prompt = "What's the note?", command = note)))
        assertTrue(needsDriver(Voice(Phase.SPEAKING, prompt = "What's the note?", command = note)))
        for (phase in listOf(Phase.IDLE, Phase.WORKING, Phase.SPEAKING, Phase.DONE, Phase.FAILED)) assertFalse("$phase", needsDriver(Voice(phase, text = "Saved: buy milk", command = note)))
    }
}
