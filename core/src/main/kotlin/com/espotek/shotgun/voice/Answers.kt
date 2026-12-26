package com.espotek.shotgun.voice

/**
 * What a short answer comes to. A yes sends a message that can't be taken back, so it is only one when the whole
 * of what was said is a yes and words that add nothing. "Okay let me think" is neither yes nor no.
 */
object Answers {
    enum class Answer { YES, NO, UNCLEAR }

    /** The most words a plain answer has. */
    private const val MOST_WORDS = 5

    private const val YES = "yes|yeah|yep|yup|sure|ok|okay|go ahead(?: and do it)?|do it|go for it|please do|sounds good|affirmative|confirm|proceed|" +
        "accept|allow|allowed|approve|approved"
    private const val NO = "no|nope|nah|negative|don't|do not|not now|not yet|wait|hold on|skip|deny|denied|decline|reject|refuse|stop|cancel"
    private const val STOP = "stop|cancel|abort|never ?mind|forget it"

    /** Words that add nothing. */
    private const val FILLER = "please|thanks|thank you|then|just|now|it|that|this|that's fine"

    private fun only(phrases: String) = Regex("(?:(?:$phrases|$FILLER)(?: |$))+")
    private fun has(phrases: String) = Regex("(?:^| )(?:$phrases)(?= |$)")

    /**
     * "Send it" is how the question ends, and the microphone may hear that from the car's own speakers, with the end of
     * the message before it. So a yes counts after it but not before it, where it can be the message's.
     */
    private val plainYes = Regex("(?:send it )?" + only(YES).pattern)
    private val plainNo = only("$NO|$YES|send it|send")
    private val yes = has(YES)
    private val no = has(NO)
    private val plainStop = only(STOP)
    private val stop = has(STOP)

    fun answer(said: String): Answer {
        val text = plain(said)
        return when {
            text.count { it == ' ' } >= MOST_WORDS -> Answer.UNCLEAR
            // First: there is a yes in "no, don't do it" too.
            plainNo.matches(text) && no.containsMatchIn(text) -> Answer.NO
            plainYes.matches(text) && yes.containsMatchIn(text) -> Answer.YES
            else -> Answer.UNCLEAR
        }
    }

    /** Whether all of [said] is that the driver wants no more of this: "stop", "cancel that", "never mind". */
    fun isStop(said: String): Boolean {
        val text = plain(said)
        return text.count { it == ' ' } < 3 && plainStop.matches(text) && stop.containsMatchIn(text)
    }

    private fun plain(said: String) = said.lowercase().replace('’', '\'').replace(Regex("[^a-z']+"), " ").trim()
}
