package com.espotek.shotgun.voice

import java.io.OutputStream

/** One stretch of listening: it records from when it is made until [close], whatever happens in between. */
internal interface Ears {
    /**
     * The driver's words, once they have stopped. [partial] is told those there are so far. [enough] is asked each time
     * whether these will do, and told whether they are all there will be; if they will, they are the answer.
     * Throws [com.espotek.shotgun.CantDo] when there are none.
     */
    suspend fun words(partial: (String) -> Unit, enough: (text: String, isAll: Boolean) -> Boolean): String

    /** That was all: [words] gives what it has. */
    fun finish()

    /** Writes to [to], which it closes in the end, the recording from now on, and first [all] there is already. */
    fun passOn(to: OutputStream, all: Boolean)

    fun close()
}
