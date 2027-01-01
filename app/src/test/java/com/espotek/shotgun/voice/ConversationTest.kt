package com.espotek.shotgun.voice

import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Asked
import com.espotek.shotgun.live.Did
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.live.Live
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.router.Command
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.Runnable
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.OutputStream
import java.util.concurrent.Executors
import kotlin.coroutines.CoroutineContext

class ConversationTest {

    /** As Android's main thread is: what is started on it runs at once. */
    private class MainThread : CoroutineDispatcher() {
        lateinit var thread: Thread
        val loop = Executors.newSingleThreadScheduledExecutor { Thread(it, "main").also { made -> thread = made } }
        init { loop.submit {}.get() }
        override fun isDispatchNeeded(context: CoroutineContext) = Thread.currentThread() !== thread
        override fun dispatch(context: CoroutineContext, block: Runnable) = loop.execute(block)
    }

    /** A microphone for one stretch, whose words the test gives. */
    private inner class FakeEars(val closesByItself: () -> Unit) : Ears {
        val result = CompletableDeferred<String>()
        var isOpen = true
        var isFinished = false
        val passedOn = ArrayList<Boolean>()
        private lateinit var partial: (String) -> Unit

        override suspend fun words(partial: (String) -> Unit): String {
            this.partial = partial
            return result.await()
        }
        fun hears(text: String) = partial(text)
        override fun finish() { isFinished = true }
        override fun passOn(to: OutputStream, all: Boolean) { passedOn += all }
        override fun recording() = "wav of ${result.getCompleted()}".toByteArray()
        override fun close() { isOpen = false }
    }

    private val main = MainThread()
    private val scope = CoroutineScope(SupervisorJob() + main)
    private val live = Live()
    private val opened = ArrayList<FakeEars>()
    private val said = ArrayList<String>()
    private val cutOff = ArrayList<String>()
    private val done = ArrayList<Did>()
    private val sounds = ArrayList<Pair<Cue, Boolean>>()

    /** Until it is completed, whatever is being said goes on. */
    private var speech = CompletableDeferred(Unit)

    /** Not during a call, for one. */
    private var canSpeak = true
    private var refusesMic: CantDo? = null
    private var carryOut: suspend (Command, Talk) -> Outcome = { command, _ -> Outcome("$command") }
    private val mic = Mic { error("never opened here") }
    private val shown = ArrayList<Voice>()
    private lateinit var watcher: Job

    private val conversation = conversation()
    private fun conversation(tickMs: Long = 60_000) = Conversation(
        scope, live, themes = { emptyList() },
        listenTo = { _, closed -> refusesMic?.let { throw it }; assertTrue("two microphones at once", opened.none { it.isOpen }); FakeEars(closed).also(opened::add) },
        say = { text -> said += text; var over = false; try { speech.await(); delay(5); over = true } finally { if (!over) cutOff += text }; canSpeak },
        sound = { cue, withMusic -> sounds += cue to withMusic },
        carryOut = { command, talk -> carryOut(command, talk) },
        remember = { done += it },
        tickMs = tickMs,
    )

    @After
    fun stop() { main.loop.shutdownNow() }

    private fun test(body: suspend () -> Unit) = runBlocking {
        watcher = scope.launch { live.state.collect { if (shown.lastOrNull() != it.voice) shown += it.voice } }
        withTimeout(20_000) { withContext(main) { body() } }
        // MainActivity and CarSession take a prompt to mean that somebody has to be there.
        assertTrue(shown.all { it.prompt == null || it.phase == Phase.SPEAKING || it.phase == Phase.LISTENING })
    }

    private suspend fun until(wanted: (Voice) -> Boolean): Voice = withTimeout(9_000) { live.state.first { wanted(it.voice) }.voice }
    private suspend fun until(phase: Phase) = until { it.phase == phase }
    private fun now() = live.state.value.voice
    private suspend fun settle() = delay(30)

    /** All that was open is closed, and nothing is shown. */
    private fun assertLetGo() {
        assertTrue(opened.none { it.isOpen })
        assertEquals(Voice(), now())
    }

    private val music = Asked(Kind.MUSIC, "Music", "NewPipe", null, "jazz")
    private val toMum = Asked(Kind.MESSAGE, "WhatsApp to Mum", "WhatsApp", null, "Mum")

    private val listening = Cue.LISTENING to false
    private val heard = Cue.HEARD to false

    @Test
    fun aSongIsHeardFromTheButtonToItsStart() = test {
        carryOut = { _, talk -> talk.asked = music; Outcome("jazz") }
        conversation.listen(mic)
        settle()
        assertEquals(listOf(listening), sounds)
        // At the press, and not when the last words have been made out. Once, however often it is pressed.
        conversation.press()
        conversation.press()
        assertEquals(listOf(listening, heard), sounds)
        opened.single().result.complete("play jazz")
        until(Phase.DONE)
        settle()
        assertEquals(listOf(listening, heard, Cue.DONE to true), sounds)
    }

    @Test
    fun nothingIsHeardOverAnAnswerNorAfterWhatIsReadOut() = test {
        carryOut = { _, talk -> talk.asked = toMum; talk.ask("What should I say?"); Outcome("Sent.", isSaid = true) }
        conversation.listen(mic)
        settle()
        conversation.press()
        opened[0].result.complete("message Mum")
        until { it.phase == Phase.LISTENING && it.prompt != null }
        settle()
        conversation.press()
        opened[1].result.complete("running late")
        until(Phase.DONE)
        settle()
        assertEquals(listOf(listening, heard, heard), sounds)
    }

    @Test
    fun nothingIsCalledDoneThatIsnt() = test {
        for ((kind, outcome) in listOf(
            Kind.MESSAGE to Outcome("On its way.", isOver = false), Kind.CALL to Outcome("Calling Mum"), Kind.GEMINI to Outcome(""), Kind.MUSIC to Outcome("Nothing found.", isDone = false),
        )) {
            carryOut = { _, talk -> talk.asked = music.copy(kind = kind); outcome }
            conversation.say("something", mic)
            until { it.phase == Phase.DONE || it.phase == Phase.FAILED }
            settle()
            conversation.cancel()
        }
        assertEquals(emptyList<Any>(), sounds)
        carryOut = { _, talk -> talk.asked = music.copy(kind = Kind.NAVIGATE); Outcome("Smith St") }
        conversation.say("something", mic)
        until(Phase.DONE)
        settle()
        assertEquals(listOf(Cue.DONE to false), sounds)
    }

    @Test
    fun whatTakesLongIsHeardToGoOnUntilItIsDone() = test {
        val answer = CompletableDeferred<Unit>()
        carryOut = { _, talk -> talk.asked = music; talk.working("Finding jazz…"); delay(150); talk.working("Still finding jazz…"); answer.await(); Outcome("jazz") }
        conversation(tickMs = 100).say("play jazz", mic)
        delay(350)
        answer.complete(Unit)
        until(Phase.DONE)
        settle()
        val (ticks, others) = sounds.toList().partition { it.first == Cue.WORKING }
        assertTrue("${ticks.size} in 350 ms", ticks.size in 2..3)
        assertEquals(listOf(Cue.DONE to true), others)
        delay(250)
        assertEquals(ticks.size + 1, sounds.size)
    }

    @Test
    fun geminiIsNotTalkedOver() = test {
        carryOut = { _, talk -> talk.asked = music.copy(kind = Kind.GEMINI); talk.passOn(OutputStream.nullOutputStream(), all = true); talk.working("Listening…"); delay(300); Outcome("") }
        conversation(tickMs = 50).say("ask Gemini", mic)
        until(Phase.DONE)
        assertEquals(emptyList<Any>(), sounds)
    }

    @Test
    fun aMicrophoneThatDoesntOpenOrGoesByItselfIsSilent() = test {
        refusesMic = CantDo("The car isn't connected.")
        conversation.listen(mic)
        until(Phase.FAILED)
        assertEquals(emptyList<Any>(), sounds)
        refusesMic = null
        conversation.listen(mic)
        settle()
        opened.single().closesByItself()
        assertTrue(opened.single().isFinished)
        assertEquals(listOf(listening), sounds)
    }

    @Test
    fun theButtonCutsAQuestionShortAndHearsItsAnswer() = test {
        carryOut = { _, talk -> Outcome(talk.ask("What's the note?")) }
        speech = CompletableDeferred()
        conversation.say("take a note", mic)
        until { it.prompt == "What's the note?" && it.phase == Phase.SPEAKING }
        settle()
        assertTrue(opened.isEmpty())
        assertTrue(conversation.press())
        until { it.prompt == "What's the note?" && it.phase == Phase.LISTENING }
        assertEquals(listOf("What's the note?"), cutOff)
        settle()
        assertFalse(opened.single().isFinished)
        assertTrue(conversation.press())
        assertTrue(opened.single().isFinished)
        speech = CompletableDeferred(Unit)
        opened.single().result.complete("ring the plumber")
        assertEquals("ring the plumber", until(Phase.DONE).text)
        until(Phase.IDLE)
        assertLetGo()
    }

    @Test
    fun theButtonEndsAWaitForSomethingBetterAndNothingElse() = test {
        carryOut = { _, talk -> talk.working("Writing it down…"); Outcome(talk.unlessPressed<String> { awaitCancellation() } ?: "as the phone heard it") }
        conversation.say("message Mum late", mic)
        until(Phase.WORKING)
        settle()
        assertTrue(conversation.press())
        assertEquals("as the phone heard it", until(Phase.DONE).text)
        carryOut = { _, talk -> Outcome(talk.unlessPressed { delay(20); "better" } ?: "worse") }
        conversation.say("message Mum late", mic)
        assertEquals("better", until { it.phase == Phase.DONE && it.text != "as the phone heard it" }.text)
        // Dropped for something else, it is over altogether.
        carryOut = { _, talk -> Outcome(talk.unlessPressed<String> { awaitCancellation() } ?: "never") }
        conversation.say("message Mum late", mic)
        settle()
        conversation.cancel()
        settle()
        assertLetGo()
        assertFalse(shown.any { it.text == "never" })
    }

    @Test
    fun theRecordingIsOfTheLastThingSaidAndNoneOfWhatWasTapped() = test {
        val recordings = ArrayList<String?>()
        carryOut = { _, talk ->
            recordings += talk.recording?.decodeToString()
            repeat(2) { talk.ask("What's the note?"); recordings += talk.recording?.decodeToString() }
            Outcome("ok")
        }
        conversation.listen(mic)
        settle()
        opened[0].result.complete("take a note")
        until { it.phase == Phase.LISTENING && it.prompt != null }
        settle()
        opened[1].result.complete("ring the plumber")
        until { it.heard == "ring the plumber" }
        until { it.phase == Phase.LISTENING && it.heard == "" }
        settle()
        conversation.answer("a tap")
        until(Phase.DONE)
        assertEquals(listOf("wav of take a note", "wav of ring the plumber", null), recordings)
    }

    @Test
    fun theReadingBackOfAMessageIsNotCutShort() = test {
        carryOut = { _, talk -> Outcome(if (talk.agreed("WhatsApp to Mum: late. Send it?")) "sent" else "not sent") }
        speech = CompletableDeferred()
        conversation.say("message Mum late", mic)
        until { it.phase == Phase.SPEAKING }
        settle()
        assertFalse(conversation.press())
        assertTrue(cutOff.isEmpty())
        conversation.cancel()
        settle()
        assertLetGo()
    }

    @Test
    fun helpSaysWhatThereIsAndThenDoesIt() = test {
        conversation.say("help", mic)
        until { it.phase == Phase.LISTENING }
        assertTrue(said.single().startsWith("I can play something"))
        settle()
        opened.single().result.complete("play jazz")
        assertEquals("${Command.Play("jazz")}", until(Phase.DONE).text)
        until(Phase.IDLE)
        assertLetGo()
    }

    @Test
    fun aCommandFromStartToFinish() = test {
        val finding = CompletableDeferred<Unit>()
        carryOut = { command, talk ->
            assertEquals(Command.Play("jazz"), command)
            talk.asked = music
            talk.working("Finding jazz…")
            finding.await()
            Outcome("Kind of Blue")
        }
        conversation.listen(mic)
        assertEquals(Voice(Phase.LISTENING), now())
        settle()
        opened.single().hears("play")
        assertEquals(Voice(Phase.LISTENING, heard = "play"), now())
        opened.single().result.complete("play jazz")
        assertEquals(Voice(Phase.WORKING, heard = "play jazz", text = "Finding jazz…", command = music), until(Phase.WORKING))
        assertFalse(opened.single().isOpen)
        finding.complete(Unit)
        assertEquals(Voice(Phase.DONE, heard = "play jazz", text = "Kind of Blue", command = music), until(Phase.DONE))
        assertEquals(listOf(Triple("jazz", "Kind of Blue", true)), done.map { Triple(it.subject, it.text, it.ok) })
        val from = System.nanoTime()
        until(Phase.IDLE)
        assertTrue((System.nanoTime() - from) / 1_000_000 in 2_200..3_500)
        assertLetGo()
        assertEquals(emptyList<String>(), said)
    }

    @Test
    fun aFailureIsSaidThenShown() = test {
        carryOut = { _, talk -> talk.asked = music; throw CantDo("NewPipe didn't play jazz.") }
        conversation.say("play jazz", mic)
        until(Phase.FAILED)
        assertEquals(listOf("NewPipe didn't play jazz."), said)
        assertEquals(listOf(Phase.SPEAKING, Phase.FAILED), shown.map { it.phase }.takeLast(2))
        assertEquals(false, done.single().ok)
        conversation.cancel()
        assertLetGo()
    }

    @Test
    fun aMistakeInTheAppIsSaidTooAndEnds() = test {
        carryOut = { _, _ -> error("boom") }
        conversation.say("play jazz", mic)
        val failed = until(Phase.FAILED)
        assertFalse("boom" in failed.text)
        until(Phase.IDLE)
        assertLetGo()
    }

    @Test
    fun aMicrophoneThatWontOpen() = test {
        refusesMic = CantDo("Something else is using it.")
        conversation.listen(mic)
        assertEquals("Something else is using it.", until(Phase.FAILED).text)
        assertEquals(emptyList<Did>(), done)
        until(Phase.IDLE)
    }

    private fun asksToSend() {
        carryOut = { _, talk -> talk.asked = toMum; Outcome(if (talk.agreed("Send it?")) "Sent." else "Not sent.") }
    }

    @Test
    fun aYesBySpeaking() = test {
        asksToSend()
        conversation.say("tell Mum hi", mic)
        val asking = until { it.phase == Phase.LISTENING }
        assertEquals(Voice(Phase.LISTENING, "", "Send it?", "Send it?", listOf("Yes", "No"), toMum), asking)
        assertTrue(shown.any { it.phase == Phase.SPEAKING && it.prompt == "Send it?" && it.options == listOf("Yes", "No") && it.heard == "tell Mum hi" })
        settle()
        opened.single().result.complete("yes please")
        val sent = until(Phase.DONE)
        assertEquals("Sent.", sent.text)
        assertNull(sent.prompt)
        assertEquals(emptyList<String>(), sent.options)
    }

    @Test
    fun aTapWhileTheQuestionIsReadOutStopsIt() = test {
        asksToSend()
        speech = CompletableDeferred()
        conversation.say("tell Mum hi", mic)
        until(Phase.SPEAKING)
        settle()
        conversation.answer("Yes")
        assertEquals("Sent.", until(Phase.DONE).text)
        assertEquals(listOf("Send it?"), cutOff)
        assertEquals(0, opened.size)
    }

    @Test
    fun aTapWhileListeningClosesTheMicrophone() = test {
        asksToSend()
        conversation.say("tell Mum hi", mic)
        until(Phase.LISTENING)
        settle()
        conversation.answer("No")
        assertEquals("Not sent.", until(Phase.DONE).text)
        assertFalse(opened.single().isOpen)
        // Answered already: a second tap does nothing.
        conversation.answer("Yes")
        settle()
        assertEquals("Not sent.", now().text)
    }

    @Test
    fun silenceIsAskedAboutOnceAndIsThenANo() = test {
        asksToSend()
        conversation.say("tell Mum hi", mic)
        until(Phase.LISTENING)
        settle()
        opened[0].result.completeExceptionally(CantDo("I didn't catch that."))
        until { it.phase == Phase.LISTENING && it.prompt == "Was that a yes or a no?" }
        settle()
        opened[1].result.complete("send it")
        assertEquals("Not sent.", until(Phase.DONE).text)
        assertEquals(listOf("Send it?", "Was that a yes or a no?"), said)
    }

    @Test
    fun nobodyAgreesToWhatWasntReadOut() = test {
        asksToSend()
        canSpeak = false
        conversation.say("tell Mum hi", mic)
        assertEquals("Not sent.", until(Phase.DONE).text)
        assertEquals(listOf("Send it?"), said)
        assertEquals("listened for an answer", 0, opened.size)

        // Nor when it is the second question that can't be.
        canSpeak = true
        conversation.say("tell Mum hi", mic)
        until(Phase.LISTENING)
        settle()
        canSpeak = false
        opened.single().result.complete("what")
        assertEquals("Not sent.", until(Phase.DONE).text)
        assertEquals(1, opened.size)

        // What can't do harm is asked all the same: it is on the screen.
        carryOut = { _, talk -> Outcome(talk.ask("What should I play?")) }
        conversation.say("play", mic)
        until(Phase.LISTENING)
        settle()
        opened.last().result.complete("jazz")
        assertEquals("jazz", until(Phase.DONE).text)
    }

    @Test
    fun listeningAnewDropsWhatWasUnderWayAndIsNeverIdleInBetween() = test {
        val phases = ArrayList<Phase>()
        carryOut = { _, talk -> talk.asked = music; talk.working("Finding…"); awaitCancellation() }
        conversation.listen(mic)
        settle()
        opened[0].result.complete("play jazz")
        until(Phase.WORKING)
        val watching = scope.launch { live.state.collect { phases += it.voice.phase } }
        conversation.listen(mic)
        assertEquals(Voice(Phase.LISTENING), now())
        settle()
        conversation.listen(mic)
        settle()
        assertEquals(3, opened.size)
        assertEquals(listOf(false, false, true), opened.map { it.isOpen })
        assertFalse(Phase.IDLE in phases)
        assertEquals(Voice(Phase.LISTENING), now())
        watching.cancel()
        conversation.cancel()
        settle()
        assertLetGo()
        assertEquals(emptyList<Did>(), done)
    }

    @Test
    fun cancelledAtAnyMomentItLetsGo() = test {
        // While the question is read out, while it listens for the answer, and while the outcome is up.
        for (moment in 0..3) {
            asksToSend()
            speech = if (moment == 0) CompletableDeferred() else CompletableDeferred(Unit)
            conversation.say("tell Mum hi", mic)
            settle()
            if (moment >= 2) opened.last().result.complete("yes")
            if (moment == 3) until(Phase.DONE)
            conversation.cancel()
            assertEquals(Voice(), now())
            settle()
            assertLetGo()
        }
    }

    @Test
    fun whatCantBeTakenBackIsDoneAndRememberedAnyway() = test {
        val sending = CompletableDeferred<Unit>()
        carryOut = { _, talk -> talk.asked = toMum; talk.surely { sending.await(); Outcome("Sent.", isSaid = true, record = "hi") } }
        conversation.say("tell Mum hi", mic)
        settle()
        conversation.listen(mic)
        settle()
        sending.complete(Unit)
        settle()
        assertEquals(listOf(Triple("Mum", "hi", true)), done.map { Triple(it.subject, it.text, it.ok) })
        assertEquals(Voice(Phase.LISTENING), now())
        assertEquals(emptyList<String>(), said)
        conversation.cancel()
        settle()
        assertLetGo()
    }

    @Test
    fun aSlowSendGoesOnByItselfAndIsRememberedOnce() = test {
        val sending = CompletableDeferred<Unit>()
        carryOut = { _, talk -> talk.asked = toMum; talk.surely { sending.await(); Outcome("Sent.", isSaid = true, record = "hi") } }
        conversation.say("tell Mum hi", mic)
        assertEquals("On its way.", until(Phase.DONE).text)
        until(Phase.IDLE)
        assertEquals(emptyList<Did>(), done)
        sending.complete(Unit)
        settle()
        assertEquals(listOf(Triple("Mum", "hi", true)), done.map { Triple(it.subject, it.text, it.ok) })
        assertEquals("nothing more to say", emptyList<String>(), said)
        assertLetGo()
    }

    @Test
    fun aSlowSendThatFailsIsToldOfOnceNothingElseGoesOn() = test {
        val sending = CompletableDeferred<Unit>()
        carryOut = { command, talk -> if (command is Command.Play) Outcome("jazz") else { talk.asked = toMum; talk.surely { sending.await(); throw CantDo("It wasn't sent.") } } }
        conversation.say("tell Mum hi", mic)
        until(Phase.DONE)
        conversation.listen(mic)
        settle()
        sending.complete(Unit)
        settle()
        assertEquals("the driver is speaking", emptyList<String>(), said)
        opened.single().result.complete("play jazz")
        assertEquals("jazz", until(Phase.DONE).text)
        until { it.text == "WhatsApp to Mum: It wasn't sent." }
        until(Phase.FAILED)
        assertEquals(listOf("WhatsApp to Mum: It wasn't sent."), said)
        assertEquals(listOf(false), done.map { it.ok })
        until(Phase.IDLE)
        assertLetGo()
    }

    @Test
    fun theButtonSilencesWhatIsReadBack() = test {
        carryOut = { _, _ -> Outcome("Saved: ring the plumber", isSaid = true) }
        speech = CompletableDeferred()
        conversation.say("take a note", mic)
        until(Phase.SPEAKING)
        settle()
        assertTrue(conversation.press())
        until(Phase.DONE)
        assertEquals(listOf("Saved: ring the plumber"), cutOff)
        assertTrue("it listens at the next press, not at this one", opened.isEmpty())
        assertFalse(conversation.press())
        until(Phase.IDLE)
        assertLetGo()
    }

    @Test
    fun whatCantBeTakenBackIsRememberedOnceWhenAllGoesWell() = test {
        carryOut = { _, talk -> talk.asked = toMum; talk.surely { throw CantDo("I can't reach your messages.") } }
        conversation.say("tell Mum hi", mic)
        assertEquals("I can't reach your messages.", until(Phase.FAILED).text)
        assertEquals(listOf("I can't reach your messages." to false), done.map { it.text to it.ok })
    }

    @Test
    fun geminiGetsTheRestOfTheRecording() = test {
        val talking = CompletableDeferred<Unit>()
        carryOut = { command, talk ->
            talk.asked = Asked(Kind.GEMINI, "Gemini")
            talk.passOn(OutputStream.nullOutputStream(), all = !(command as Command.Gemini).alone)
            talking.await()
            Outcome("")
        }
        conversation.listen(mic)
        settle()
        opened.single().hears("Gemini turn on")
        settle()
        assertEquals("Gemini turn on", now().heard)
        // Not before the driver says that was all.
        assertTrue(opened.single().passedOn.isEmpty())
        assertTrue(conversation.press())
        opened.single().result.complete("Gemini turn on the lights")
        settle()
        assertEquals(listOf(true), opened.single().passedOn)
        assertTrue(opened.single().isOpen)
        talking.complete(Unit)
        until(Phase.DONE)
        assertFalse(opened.single().isOpen)

        // From a button there is no recording yet, and one is opened.
        conversation.say("Gemini", mic)
        until(Phase.DONE)
        assertEquals(listOf(false), opened[1].passedOn)
        assertFalse(opened[1].isOpen)
    }

    private fun talksToGemini(connected: CompletableDeferred<Unit>) {
        carryOut = { command, talk ->
            talk.asked = Asked(Kind.GEMINI, "Gemini")
            talk.working("Opening…")
            connected.await()
            talk.passOn(OutputStream.nullOutputStream(), all = !(command as Command.Gemini).alone)
            awaitCancellation()
        }
    }

    @Test
    fun theButtonEndsGemini() = test {
        // While it hears the driver, and before it does.
        for (isConnected in listOf(true, false)) {
            talksToGemini(if (isConnected) CompletableDeferred(Unit) else CompletableDeferred())
            conversation.listen(mic)
            settle()
            opened.last().result.complete("Gemini turn on the lights")
            settle()
            assertEquals(if (isConnected) listOf(true) else emptyList(), opened.last().passedOn)
            assertTrue(conversation.press())
            assertEquals(Voice(), now())
            settle()
            assertLetGo()
        }
        // Its own microphone, that is.
        conversation.listen(mic)
        settle()
        opened.first().closesByItself()
        assertEquals(Voice(Phase.LISTENING), now())
        // From a button on the page it is the same.
        talksToGemini(CompletableDeferred(Unit))
        conversation.say("Gemini", mic)
        settle()
        assertEquals(listOf(false), opened.last().passedOn)
        assertTrue(conversation.press())
        settle()
        assertLetGo()
    }

    @Test
    fun aPressIsForAFreshCommandWhenNothingListens() = test {
        assertFalse(conversation.press())
        conversation.say("play jazz", mic)
        until(Phase.DONE)
        assertFalse(conversation.press())
    }

    @Test
    fun theButtonWhileItListensMeansThatWasAll() = test {
        talksToGemini(CompletableDeferred(Unit))
        conversation.listen(mic)
        settle()
        assertTrue(conversation.press())
        assertTrue(opened[0].isFinished)
        opened[0].result.complete("Gemini turn on the lights")
        settle()
        assertEquals(listOf(true), opened[0].passedOn)
        assertEquals(Phase.WORKING, now().phase)
        assertEquals(1, opened.size)

        // Its name alone: what it is to hear is still to come, in the same recording.
        conversation.listen(mic)
        settle()
        assertTrue(conversation.press())
        opened[1].result.complete("Gemini")
        settle()
        assertEquals(listOf(false), opened[1].passedOn)
        assertEquals(listOf(false, true), opened.map { it.isOpen })
        conversation.cancel()
        settle()
        assertLetGo()
    }

    @Test
    fun whatNoPhraseFitsIsForClaude() = test {
        conversation.listen(mic)
        settle()
        opened[0].result.complete("mumble")
        assertEquals("${Command.Ask("mumble", isQuestion = false)}", until(Phase.DONE).text)
        conversation.say("help", mic)
        until { it.phase == Phase.LISTENING }
        settle()
        opened[1].result.complete("mumble again")
        assertEquals("${Command.Ask("mumble again", isQuestion = false)}", until(Phase.DONE).text)
    }

    @Test
    fun aNoteThatWasMisheardIsStillANote() = test {
        carryOut = { command, talk -> Outcome(if (command == Command.Note("")) talk.ask("What's the note?") else "$command") }
        conversation.listen(mic)
        settle()
        opened[0].result.complete("I don't know")
        until { it.phase == Phase.LISTENING && it.prompt == "What's the note?" }
        settle()
        // But only as the first thing said: an answer stays what it is.
        opened[1].result.complete("I don't know")
        assertEquals("I don't know", until(Phase.DONE).text)
    }

    @Test
    fun stopEndsAQuestion() = test {
        carryOut = { _, talk -> talk.asked = music; Outcome(talk.ask("What should I play?")) }
        conversation.say("play", mic)
        until(Phase.LISTENING)
        settle()
        opened.single().result.complete("never mind")
        assertEquals("Okay, never mind.", until(Phase.FAILED).text)
    }

    @Test
    fun finishReachesTheMicrophoneAndOtherwiseDoesNothing() = test {
        conversation.finish()
        conversation.answer("Yes")
        conversation.cancel()
        conversation.listen(mic)
        settle()
        conversation.finish()
        assertTrue(opened.single().isFinished)
        opened.single().result.complete("play jazz")
        until(Phase.DONE)
        conversation.finish()
        until(Phase.IDLE)
        assertLetGo()
    }

    /** Whoever shows the state may drop it the very moment it changes. */
    @Test
    fun cancelledAsSoonAsItShows() = test {
        var isDropped = false
        val dropping = scope.launch {
            live.state.collect {
                if (it.voice.phase == Phase.LISTENING && !isDropped) {
                    isDropped = true
                    conversation.cancel()
                }
            }
        }
        conversation.listen(mic)
        settle()
        dropping.cancel()
        assertTrue(isDropped)
        assertLetGo()
    }

    @Test
    fun droppedFromWithinTheVeryFirstStep() = test {
        val before = scope.coroutineContext[Job]!!.children.toSet()
        carryOut = { _, talk -> talk.asked = music; conversation.cancel(); talk.working("Finding…"); awaitCancellation() }
        conversation.say("play jazz", mic)
        settle()
        assertLetGo()
        assertEquals("still running", 0, scope.coroutineContext[Job]!!.children.count { it !in before })
    }

    @Test
    fun oneDroppedWhileItWaitsForTheLastOneNeverStarts() = test {
        val started = ArrayList<Command>()
        carryOut = { command, _ ->
            started += command
            try { awaitCancellation() } finally { withContext(NonCancellable) { delay(50) } }
        }
        conversation.say("play jazz", mic)
        settle()
        conversation.say("take me home", mic)
        conversation.cancel()
        delay(150)
        assertEquals(listOf<Command>(Command.Play("jazz")), started)
        assertLetGo()
    }

    @Test
    fun longerWordsStayLonger() {
        assertEquals(2_500L, Conversation.glance("Sent."))
        assertTrue(Conversation.glance("x".repeat(80)) in 3_000L..5_000L)
        assertEquals(6_000L, Conversation.glance("x".repeat(400)))
    }
}
