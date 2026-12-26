package com.espotek.shotgun.stage

import com.espotek.shotgun.CantDo

/**
 * The last touch on a page. What reaches other people, or opens the microphone, is done for whoever touches the page, and
 * never because its script thought of it. Main thread only; the times are in ms, all from one clock.
 */
internal class Touch {
    private var at: Long? = null

    /** The question that was open as the finger came down. */
    private var prompt: String? = null

    /** A finger is on the page, or has just left it. [isNew] as it comes down. */
    fun felt(isNew: Boolean, prompt: String?, now: Long) {
        if (isNew) this.prompt = prompt
        at = now
    }

    /** Whether the page may do [name] now. Not an answer to a question that is over, or to the one after it. Throws [CantDo] when nobody has touched it. */
    fun allows(name: String, prompt: String?, now: Long): Boolean {
        if (name !in TOUCHED) return true
        if (at.let { it == null || now - it > LATEST_MS }) throw CantDo("That only works when you tap it.")
        return name != "answer" || prompt == this.prompt
    }

    private companion object {
        val TOUCHED = setOf("listen", "say", "answer")

        /** A page that is busy hears of a tap late. Later than this it never does: it hangs, and has been ended. See [Hang]. */
        const val LATEST_MS = 12_000L
    }
}
