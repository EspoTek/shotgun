package com.espotek.shotgun.voice

import com.espotek.shotgun.voice.Answers.Answer.NO
import com.espotek.shotgun.voice.Answers.Answer.UNCLEAR
import com.espotek.shotgun.voice.Answers.Answer.YES
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AnswersTest {
    private fun all(wanted: Answers.Answer, vararg said: String) = said.forEach { assertEquals(it, wanted, Answers.answer(it)) }

    @Test
    fun aPlainYes() = all(
        YES, "yes", "Yes", "Yeah go ahead", "ok do it", "okay do it", "Sure.", "yes please", "yes, please!", "go ahead and do it", "yes thank you", "sure, go ahead", "that's fine, do it",
        "Yep.", "confirm",
        // The end of the question from the speakers, and then the driver.
        "send it yes", "Send it? Yeah, go ahead.",
    )

    @Test
    fun aNoWinsOverAYes() = all(
        NO, "no", "No", "no don't do it", "nope", "not now", "no thanks", "no, thank you", "no do it", "yes no", "don’t send it", "do not send it", "cancel", "stop", "hold on please", "wait",
        "don't send", "yes don't send it", "send it no",
    )

    @Test
    fun anythingMoreIsNeither() = all(
        UNCLEAR, "", "   ...  ", "please", "what was that", "ok let me think about it", "sure, but what does it do?", "yes but why", "okay what", "do it later", "go ahead and explain",
        "yes yes yes yes yes yes", "yesterday", "notable knowledge", "yes tell him I'm late", "Yes by Coldplay",
    )

    @Test
    fun theQuestionHeardFromTheSpeakersIsNoAnswer() = all(
        UNCLEAR, "send it", "Send it?", "send", "late send it", "was that a yes or a no", "a yes or a no", "yes or a no",
        // Of a message that ends in a yes. A driver who says it that way is asked once more.
        "yes send it", "okay. Send it?", "sounds good send it", "sure. Send it?", "please do. Send it?", "do it. Send it?", "go ahead. Send it?", "okay then send", "send it yes send it",
    )

    @Test
    fun stops() {
        listOf("stop", "cancel that", "Stop, please.", "never mind", "nevermind", "forget it", "cancel").forEach { assertTrue(it, Answers.isStop(it)) }
        listOf("", "please", "stop the server", "cancel culture podcast", "Stop by the Spice Girls", "yes", "no").forEach { assertFalse(it, Answers.isStop(it)) }
    }
}
