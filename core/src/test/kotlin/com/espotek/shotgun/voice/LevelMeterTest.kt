package com.espotek.shotgun.voice

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.sin

class LevelMeterTest {
    private val rate = 16_000

    /** A tone as loud as [peak] of the loudest there is. */
    private fun tone(peak: Double, seconds: Double) = ByteArray((rate * seconds).toInt() * 2).also {
        for (i in 0 until it.size / 2) {
            val sample = (sin(2 * PI * 440 * i / rate) * peak * 32767).toInt()
            it[2 * i] = sample.toByte()
            it[2 * i + 1] = (sample shr 8).toByte()
        }
    }

    private fun levels(sound: ByteArray, piece: Int, meter: LevelMeter = LevelMeter(rate)): List<Float> = buildList {
        sound.toList().chunked(piece).forEach { meter.add(it.toByteArray(), it.size) { level -> add(level) } }
    }

    @Test
    fun twentyASecond() = assertEquals(20, levels(tone(0.1, 1.0), 640).size)

    @Test
    fun silenceIsNothingAndShoutingIsAll() {
        assertEquals(0f, levels(ByteArray(32_000), 640).last(), 0f)
        assertEquals(1f, levels(tone(0.9, 1.0), 640).last(), 0.01f)
    }

    @Test
    fun speechIsInBetween() = levels(tone(0.05, 1.0), 640).last().let { assertTrue("$it", it in 0.3f..0.8f) }

    /** A pipe may hand over half a sample. */
    @Test
    fun anyPiecesGiveTheSame() = assertEquals(levels(tone(0.1, 0.5), 640), levels(tone(0.1, 0.5), 333))

    @Test
    fun itFallsSlowerThanItRises() {
        val meter = LevelMeter(rate)
        val up = levels(tone(0.9, 0.05), 1600, meter).single()
        val down = levels(ByteArray(1600), 1600, meter).single()
        assertTrue("$up, $down", up > 0.6f && down > up / 2)
    }
}
