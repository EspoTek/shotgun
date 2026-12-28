package net.prototux.aare.auto

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SuggestionsTest {
    // Waze 5.30 on the Pixel. Two entries for the same landmark have different addresses.
    private val swanston = "Federation Square, Swanston St, Melbourne"
    private val flinders = "Federation Square, Flinders Street, Melbourne VIC, Australia"
    private val zoo = "Melbourne Zoo, Elliott Av, Parkville"
    private val search = Suggestions("Federation Square")

    @Test fun ignoreOldAndMissingSearchFields() {
        assertNull(search.ready("Melbourne Zoo", listOf(zoo), 0))
        assertNull(search.ready("Melbourne Zoo", listOf(zoo), 1000))
        assertNull(search.ready(null, listOf(zoo), 2000))
        assertNull(search.ready("Federation Square", emptyList(), 3000))
    }

    @Test fun aSecondResultChangesWhatTheDriverMustBeAsked() {
        val both = listOf(swanston, flinders)
        assertNull(search.ready("Federation Square", listOf(swanston), 0))
        assertNull(search.ready("Federation Square", both, 450))
        assertNull(search.ready("Federation Square", both, 800))
        assertEquals(both, search.ready("Federation Square", both, 1300))
    }

    @Test fun aDisappearingResultMustSettleAgain() {
        val row = listOf(swanston)
        assertNull(search.ready("Federation Square", row, 0))
        assertNull(search.ready("Federation Square", emptyList(), 500))
        assertNull(search.ready("Federation Square", row, 1200))
        assertEquals(row, search.ready("Federation Square", row, 2000))
    }
}
