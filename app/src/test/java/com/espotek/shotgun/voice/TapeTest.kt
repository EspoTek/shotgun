package com.espotek.shotgun.voice

import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.OutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit.SECONDS

class TapeTest {
    @Test
    fun aWavIsAllOfItWithItsSizeInFront() {
        val tape = Tape().apply { add(byteArrayOf(1, 2)); add(byteArrayOf(3, 4)) }
        val wav = tape.wav()
        assertEquals(48, wav.size)
        assertEquals("RIFF", wav.decodeToString(0, 4))
        assertEquals(listOf<Byte>(4, 0, 0, 0, 1, 2, 3, 4), wav.takeLast(8))
    }


    /** Takes nothing until [starts]. */
    private class Slow(private val starts: CountDownLatch = CountDownLatch(0)) : OutputStream() {
        private val got = ByteArrayOutputStream()
        private val closed = CountDownLatch(1)
        override fun write(b: Int) = throw UnsupportedOperationException()
        override fun write(b: ByteArray) { starts.await(); got.write(b) }
        override fun close() = closed.countDown()
        fun all(): String { check(closed.await(5, SECONDS)) { "never closed" }; return got.toString() }
    }

    private fun Tape.add(text: String) = add(text.toByteArray())

    @Test
    fun whoComesLateMissesNothingUnlessItAsksTo() {
        val tape = Tape()
        val first = Slow().also { tape.playTo(it, from = 0) }
        tape.add("one ")
        val all = Slow().also { tape.playTo(it, from = 0) }
        val rest = Slow().also { tape.playTo(it, from = tape.size) }
        tape.add("two")
        tape.end()
        assertEquals(listOf("one two", "one two", "two"), listOf(first, all, rest).map { it.all() })
        assertEquals("one two", Slow().also { tape.playTo(it, from = 0) }.all())
    }

    @Test
    fun aSlowListenerHoldsUpNobodyAndStillGetsItAll() {
        val tape = Tape()
        val starts = CountDownLatch(1)
        val slow = Slow(starts)
        val listener = tape.playTo(slow, from = 0)
        repeat(1000) { tape.add("x") }
        listener.stop()
        tape.add("y")
        starts.countDown()
        assertEquals("x".repeat(1000), slow.all())
    }

    @Test
    fun oneThatClosesItsEndIsForgotten() {
        val tape = Tape()
        val closed = CountDownLatch(1)
        tape.playTo(object : OutputStream() {
            override fun write(b: Int) = throw IOException("EPIPE")
            override fun close() = closed.countDown()
        }, from = 0)
        tape.add("one")
        check(closed.await(5, SECONDS))
        val other = Slow().also { tape.playTo(it, from = 0) }
        tape.add("two")
        tape.end()
        assertEquals("onetwo", other.all())
    }

    @Test
    fun onlyAMomentIsLeftOfALongPause() {
        // Loud, then the hum of the car with a rattle in it, then loud.
        val hum = List(40) { 200 + it % 7 * 10 }
        val pause = List(10) { 3000 } + hum + 2500 + hum + hum + List(10) { 2800 }
        assertEquals(10 + 40 + 1 + 8..10 + 40 + 1 + 80 - 1 - 8, quietest(pause))
        // Without any hum at all, too.
        assertEquals(18..41, quietest(List(10) { 900 } + List(40) { 0 } + List(5) { 900 }))
        assertEquals(null, quietest(List(10) { 900 } + List(12) { 0 } + List(5) { 900 }))
        assertEquals(null, quietest(emptyList()))
    }

    @Test
    fun whatIsPlayedLeavesOutThePauseAndNothingElse() {
        fun piece(level: Int) = ByteArray(4).also { ByteBuffer.wrap(it).order(ByteOrder.LITTLE_ENDIAN).putShort(level.toShort()).putShort(level.toShort()) }
        val tape = Tape()
        val levels = List(20) { 5000 + it } + List(60) { 10 } + List(20) { 6000 + it }
        levels.forEach { tape.add(piece(it)) }
        val got = ByteArrayOutputStream()
        val closed = CountDownLatch(1)
        tape.playTo(object : OutputStream() {
            override fun write(b: Int) = throw UnsupportedOperationException()
            override fun write(b: ByteArray) = got.write(b)
            override fun close() = closed.countDown()
        }, from = 0, pauses = listOf(10 until 90))
        tape.end()
        check(closed.await(5, SECONDS))
        assertEquals((20 + 8 + 8 + 20) * 4, got.size())
    }
}
