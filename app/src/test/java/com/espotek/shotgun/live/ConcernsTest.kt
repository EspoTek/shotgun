package com.espotek.shotgun.live

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ConcernsTest {
    @Test
    fun `a map app and an alarm are looked at`() {
        assertTrue(concerns("com.google.android.apps.maps", "navigation", isAlarmShown = false))
        // Of any kind: it can be the end of the directions.
        assertTrue(concerns("com.waze", null, isAlarmShown = false))
        assertTrue(concerns("com.google.android.deskclock", "alarm", isAlarmShown = false))
    }

    @Test
    fun `a download isn't`() {
        assertFalse(concerns("com.android.providers.downloads", "progress", isAlarmShown = false))
        assertFalse(concerns("com.android.chrome", null, isAlarmShown = false))
    }

    @Test
    fun `an alarm that is shown can end as another kind`() = assertTrue(concerns("com.google.android.deskclock", "missed_call", isAlarmShown = true))

    /** The flags are Google Maps' own (26.50, Android 14): on the way, at the next turn, and what it left behind when it was closed. */
    @Test fun `a route has a service behind it`() {
        assertTrue(isRoute("navigation", 0x14a))
        assertTrue(isRoute("navigation", 0x142))
        assertFalse(isRoute("navigation", 0x10a))
        assertFalse(isRoute(null, 0x14a))
    }
}
