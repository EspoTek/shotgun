package com.espotek.shotgun.voice

import java.io.IOException
import java.io.OutputStream
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread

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

    /** There will be no more of it. */
    fun end(): Unit = synchronized(kept) {
        isOver = true
        listeners.forEach { it.waiting += END }
        listeners.clear()
    }

    /** Writes to [to], which it closes in the end, what is recorded from now on, and first [all] there is already. */
    fun playTo(to: OutputStream, all: Boolean): Listener = synchronized(kept) {
        val listener = Listener(to)
        if (all) listener.waiting += kept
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
