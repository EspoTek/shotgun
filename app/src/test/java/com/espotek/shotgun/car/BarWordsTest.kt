package com.espotek.shotgun.car

import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import org.junit.Assert.assertEquals
import org.junit.Test

class BarWordsTest {
    @Test
    fun `a message is never empty`() {
        for (phase in Phase.entries) assert(inWords(Voice(phase = phase)).isNotBlank())
    }

    @Test
    fun `what is said, asked and done`() {
        assertEquals("Listening…", inWords(Voice(Phase.LISTENING)))
        assertEquals("play sultans of…", inWords(Voice(Phase.LISTENING, heard = "play sultans of")))
        assertEquals("Where to?", inWords(Voice(Phase.LISTENING, prompt = "Where to?", text = "Where to?")))
        assertEquals("Finding Sultans of Swing…", inWords(Voice(Phase.WORKING, heard = "play sultans of swing", text = "Finding Sultans of Swing…")))
        assertEquals("play sultans of swing", inWords(Voice(Phase.WORKING, heard = "play sultans of swing")))
    }
}
