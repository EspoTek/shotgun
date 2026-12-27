package com.espotek.shotgun.live

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MessagesTest {
    @Test
    fun `who it is from`() {
        assertEquals("Mum", whoAndWhere("Mum", ""))
        assertEquals("Mum", whoAndWhere("Mum", "Mum"))
        assertEquals("Mum in Family", whoAndWhere("Mum", "Family"))
        assertEquals("Family", whoAndWhere("", "Family"))
    }

    @Test
    fun `a long one is cut between words`() {
        assertEquals("Bring milk", "Bring milk".shortened(10))
        assertEquals("Bring…", "Bring milk home".shortened(8))
        assertTrue("word ".repeat(100).shortened(220).length <= 221)
    }
}
