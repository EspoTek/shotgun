package com.espotek.shotgun.voice

import kotlin.math.log10

/** How loud a recording is, 0 to 1, as it comes in: 16 bits, one channel, [rate] a second. Not for more than one thread. */
class LevelMeter(rate: Int) {
    private val window = rate / PER_SECOND
    private var sum = 0.0
    private var count = 0
    private var level = 0f

    /** The first half of a sample whose other half comes with the next bytes. */
    private var half: Int? = null

    /** Takes in the first [size] of [bytes], and tells [report] the level for every twentieth of a second that is full. */
    fun add(bytes: ByteArray, size: Int, report: (Float) -> Unit) {
        for (i in 0 until size) {
            val low = half
            if (low == null) {
                half = bytes[i].toInt() and 0xff
                continue
            }
            half = null
            val sample = ((bytes[i].toInt() shl 8) or low) / 32768.0
            sum += sample * sample
            if (++count == window) report(next())
        }
    }

    private fun next(): Float {
        val decibels = 10 * log10(sum / count + 1e-10)
        sum = 0.0
        count = 0
        val now = ((decibels - QUIET) / (LOUD - QUIET)).coerceIn(0.0, 1.0).toFloat()
        // Up at once, down slowly, as every meter does: speech is mostly gaps.
        level += (now - level) * if (now > level) RISE else FALL
        return level
    }

    companion object {
        const val PER_SECOND = 20

        /** A car on the road, and someone talking over it, in decibels below the loudest there is. */
        private const val QUIET = -50.0
        private const val LOUD = -14.0
        private const val RISE = 0.7f
        private const val FALL = 0.3f
    }
}
