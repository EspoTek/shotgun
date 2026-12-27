package net.prototux.aare.car

import net.prototux.aare.launch.launcherMayView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DensityTest {
    @Test
    fun `the owner's car is 160 whichever it says`() {
        assertEquals(160, CarSession.density(160))
        assertEquals(160, CarSession.density(170))
        assertEquals(240, CarSession.density(240))
        assertEquals(160, CarSession.density(0))
    }

    @Test
    fun `only the way to a place is opened with the shell's rights`() {
        assertTrue(launcherMayView("https://www.google.com/maps/dir/?api=1&destination=Zoo"))
        assertTrue(launcherMayView("https://waze.com/ul?q=Zoo&navigate=yes"))
        for (other in listOf("https://www.google.com/", "http://www.google.com/maps/dir/?", "file:///sdcard/x", "tel:000", "https://waze.com.example.com/ul?q=x")) assertFalse(other, launcherMayView(other))
    }
}
