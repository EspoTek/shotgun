package com.espotek.shotgun.voice

import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.OutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit.SECONDS

class TapeTest {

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
        val first = Slow().also { tape.playTo(it, all = true) }
        tape.add("one ")
        val all = Slow().also { tape.playTo(it, all = true) }
        val rest = Slow().also { tape.playTo(it, all = false) }
        tape.add("two")
        tape.end()
        assertEquals(listOf("one two", "one two", "two"), listOf(first, all, rest).map { it.all() })
        assertEquals("one two", Slow().also { tape.playTo(it, all = true) }.all())
    }

    @Test
    fun aSlowListenerHoldsUpNobodyAndStillGetsItAll() {
        val tape = Tape()
        val starts = CountDownLatch(1)
        val slow = Slow(starts)
        val listener = tape.playTo(slow, all = true)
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
        }, all = true)
        tape.add("one")
        check(closed.await(5, SECONDS))
        val other = Slow().also { tape.playTo(it, all = true) }
        tape.add("two")
        tape.end()
        assertEquals("onetwo", other.all())
    }
}
