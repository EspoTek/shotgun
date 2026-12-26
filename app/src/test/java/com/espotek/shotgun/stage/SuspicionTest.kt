package com.espotek.shotgun.stage

import com.espotek.shotgun.themes.Manifest
import com.espotek.shotgun.themes.Theme
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SuspicionTest {
    private fun theme(id: String, revision: Long = 0) = Theme(Manifest(1, id, id, background = "#000", swatch = listOf("#000", "#fff")), builtIn = false, revision)
    private val party = theme("party")
    private val suspicion = Suspicion()

    @Test
    fun `a theme is to blame the second time in a row`() {
        // Once can be the doing of the one before it, which died of the same crash.
        assertFalse(suspicion.falls(party, isBad = true))
        assertTrue(suspicion.falls(party, isBad = true))
        // With nothing to go back to it is made again, and gets as much of a chance.
        assertFalse(suspicion.falls(party, isBad = true))
    }

    @Test
    fun `one that was up for a while in between isn't`() {
        assertFalse(suspicion.falls(party, isBad = true))
        assertFalse(suspicion.falls(party, isBad = false))
        assertFalse(suspicion.falls(party, isBad = true))
    }

    @Test
    fun `nor is another, or a mended one`() {
        assertFalse(suspicion.falls(party, isBad = true))
        assertFalse(suspicion.falls(theme("terminal"), isBad = true))
        assertFalse(suspicion.falls(party, isBad = true))
        assertFalse(suspicion.falls(theme("party", revision = 2), isBad = true))
    }
}
