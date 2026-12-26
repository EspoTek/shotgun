package com.espotek.shotgun.voice

import java.io.Closeable

/** Where the driver is heard: the car's microphone, or the phone's own. */
fun interface Mic {
    /** Opens it and records at once. Throws [com.espotek.shotgun.CantDo] if it won't open. Called on the main thread. */
    fun open(): Recording

    /** 16 kHz, one channel, 16 bits. Read on one thread, closed on any, more than once too: a [read] under way then ends with -1. */
    interface Recording : Closeable {
        /** How many bytes were put in [buffer]; -1 once it is over, as when the car closes it. Waits for some. */
        fun read(buffer: ByteArray): Int
    }

    companion object {
        const val RATE = 16_000
    }
}
