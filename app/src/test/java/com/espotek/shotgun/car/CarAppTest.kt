package com.espotek.shotgun.car

import com.espotek.shotgun.live.Asked
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CarAppTest {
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
    fun `it stays for another theme, and for nothing else`() {
        val theme = Asked(Kind.THEME, "Theme", subject = "Terminal")
        assertTrue(isAnotherTheme(Voice(Phase.DONE, command = theme)))
        // "What themes are there?"
        assertFalse(isAnotherTheme(Voice(Phase.DONE, text = "There are Terminal and Everyday.", command = theme.copy(subject = ""))))
        assertFalse(isAnotherTheme(Voice(Phase.DONE, command = note.copy(subject = "buy milk"))))
        for (phase in Phase.entries) assertEquals("$phase", phase == Phase.DONE, isAnotherTheme(Voice(phase, command = theme)))
    }
}
