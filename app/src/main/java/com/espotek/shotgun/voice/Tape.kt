package com.espotek.shotgun.voice

import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.OutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread
import kotlin.math.abs

/**
 * A recording as it is made, kept from its start so that whoever comes to it late misses nothing. Any thread.
 *
 * Each listener gets it on a thread of its own. The recogniser takes nothing for the seconds it can need to
 * start, and whoever records must not wait for that: the car's pipe is only so long, and what is said is lost when it isn't
 * read in time.
 */
internal class Tape {
    private val kept = ArrayList<ByteArray>()
    private val listeners = ArrayList<Listener>()
    private var isOver = false

    fun add(piece: ByteArray): Unit = synchronized(kept) {
        kept += piece
        listeners.forEach { it.waiting += piece }
    }

    /** How many pieces there are so far. */
    val size get() = synchronized(kept) { kept.size }

    /** All of it so far, as a .wav. */
    fun wav(): ByteArray = synchronized(kept) {
        ByteArrayOutputStream().also { out ->
            out.write(header(kept.sumOf { it.size }))
            kept.forEach(out::write)
        }.toByteArray()
    }

    /** There will be no more of it. */
    fun end(): Unit = synchronized(kept) {
        isOver = true
        listeners.forEach { it.waiting += END }
        listeners.clear()
    }

    /**
     * Writes to [to], which it closes in the end, all there is [from] that piece on, and then what is recorded from now on. Of each of
     * the [pauses], pieces in which the driver stopped talking and started again, only a moment is left.
     */
    fun playTo(to: OutputStream, from: Int, pauses: List<IntRange> = emptyList()): Listener = synchronized(kept) {
        val listener = Listener(to)
        val quiet = pauses.mapNotNull { pause -> quietest(pause.map { loudness(kept[it]) })?.let { it.first + pause.first..it.last + pause.first } }
        for (i in from until kept.size) if (quiet.none { i in it }) listener.waiting += kept[i]
        if (isOver) listener.waiting += END else listeners += listener
        listener
    }

    inner class Listener internal constructor(to: OutputStream) {
        internal val waiting = LinkedBlockingQueue<ByteArray>()

        init {
            thread(name = "tape", isDaemon = true) {
                try {
                    to.use {
                        while (true) {
                            val piece = waiting.take()
                            if (piece === END) break
                            it.write(piece)
                        }
                    }
                } catch (_: IOException) {
                    // It closed its end; it has what it needs.
                }
                stop()
            }
        }

        /** It gets what was recorded until now, and no more. */
        fun stop(): Unit = synchronized(kept) {
            if (listeners.remove(this)) waiting += END
        }
    }

    private companion object {
        val END = ByteArray(0)
    }
}

/** Of a .wav with [size] bytes of what a [Mic] records. */
internal fun header(size: Int): ByteArray = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).run {
    put("RIFF".toByteArray()).putInt(36 + size).put("WAVEfmt ".toByteArray()).putInt(16).putShort(1).putShort(1)
    putInt(Mic.RATE).putInt(Mic.RATE * 2).putShort(2).putShort(16).put("data".toByteArray()).putInt(size)
    array()
}

/** On average, of 16 bit samples. */
private fun loudness(piece: ByteArray): Int {
    val samples = ByteBuffer.wrap(piece).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
    if (!samples.hasRemaining()) return 0
    var sum = 0L
    val count = samples.remaining()
    while (samples.hasRemaining()) sum += abs(samples.get().toInt())
    return (sum / count).toInt()
}

/**
 * The middle of the longest stretch in which nobody speaks, given how loud each piece is; what is left out of a pause. Null for one that is short already.
 * How loud nobody is depends on the car and its speed, so that is taken from the quietest pieces themselves.
 */
internal fun quietest(loudness: List<Int>): IntRange? {
    if (loudness.isEmpty()) return null
    val most = loudness.sorted()[loudness.size / 5] * 2 + 30
    var best = IntRange.EMPTY
    var start = 0
    for (i in 0..loudness.size) {
        if (i < loudness.size && loudness[i] <= most) continue
        if (i - start > best.count()) best = start until i
        start = i + 1
    }
    return (best.first + LEFT..best.last - LEFT).takeIf { !it.isEmpty() }
}

/** 160 ms on either side, so that no word loses its edge. */
private const val LEFT = 8
