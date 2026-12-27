package net.prototux.aare.car

import org.junit.Assert.assertEquals
import org.junit.Test

class DensityTest {
    @Test
    fun `the owner's car is 160 whichever it says`() {
        assertEquals(160, CarSession.density(160))
        assertEquals(160, CarSession.density(170))
        assertEquals(240, CarSession.density(240))
        assertEquals(160, CarSession.density(0))
    }
}
