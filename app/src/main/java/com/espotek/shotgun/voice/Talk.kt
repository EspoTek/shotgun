package com.espotek.shotgun.voice

import com.espotek.shotgun.live.Asked
import java.io.OutputStream

/** What whoever carries out a command can do with the driver meanwhile. */
internal interface Talk {
    /** What was asked for, as far as it is known. Shown from the next change on. */
    var asked: Asked?

    /** The driver's own voice, saying the last thing they said, as a .wav. Null when they tapped it. */
    val recording: ByteArray?

    /** Shows [text]: it is being done, and how far it is. */
    fun working(text: String)

    /** Says [text], and goes on. */
    suspend fun tell(text: String)

    /** The answer to [question], said or tapped. [options] are what can be tapped. Being told to stop is a [com.espotek.shotgun.CantDo]. */
    suspend fun ask(question: String, options: List<String> = emptyList()): String

    /**
     * A plain yes to [question]. Anything else, silence too, is asked about once more, and is then a no. It is a no at once
     * when it can't be read out to its end, as during a call.
     */
    suspend fun agreed(question: String): Boolean

    /**
     * Does [doing] to its end, and remembers how it went, even if the driver asks for something else in the middle of it.
     * For what can't be taken back: dropped half way, nobody could say whether it happened. When it takes long, it goes on by itself and this returns
     * without it; should it fail after all, the driver is told as soon as nothing else is going on.
     */
    suspend fun surely(doing: suspend () -> Outcome): Outcome

    /** What [doing] gives, or null once the driver presses the voice button: then they don't want to wait for it. */
    suspend fun <T : Any> unlessPressed(doing: suspend () -> T?): T?

    /** Gives [to], which is closed in the end, the driver's voice from now on, and first [all] that was heard of this request. */
    fun passOn(to: OutputStream, all: Boolean)
}

/** How it went, or with [isOver] false only that it goes on. [text] is shown, and said first if it [isSaid]; [record] is what the list of what was done has for it. */
internal data class Outcome(val text: String, val isSaid: Boolean = false, val record: String = text, val isDone: Boolean = true, val isOver: Boolean = true)
