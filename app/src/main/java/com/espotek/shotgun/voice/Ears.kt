package com.espotek.shotgun.voice

import java.io.OutputStream

/** One stretch of listening: it records from when it is made until [close], whatever happens in between. */
internal interface Ears {
    /**
     * All that the driver says until [finish], however long they are silent in between. [partial] is told what there is so far.
     * Throws [com.espotek.shotgun.CantDo] when there is nothing.
     */
    suspend fun words(partial: (String) -> Unit): String

    /** That was all: [words] gives what it has. The recording goes on. */
    fun finish()

    /** Writes to [to], which it closes in the end, the recording from now on, and first [all] there is already, without the long pauses. */
    fun passOn(to: OutputStream, all: Boolean)

    /** All there is so far, as a .wav. */
    fun recording(): ByteArray

    fun close()
}
