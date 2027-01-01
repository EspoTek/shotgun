package com.espotek.shotgun.voice

import android.util.Log
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Asked
import com.espotek.shotgun.live.Did
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.live.Live
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.router.Command
import com.espotek.shotgun.router.Errands
import com.espotek.shotgun.router.ThemeName
import com.espotek.shotgun.router.themeNames
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.selects.select
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.OutputStream

/**
 * One exchange with the driver at a time: it listens, works out which of a fixed set of things was asked for,
 * has it done, and keeps [com.espotek.shotgun.live.State.voice] in step. It asks for whatever
 * was left out, and says so when it doesn't understand. Main thread only.
 */
class Conversation internal constructor(
    private val scope: CoroutineScope,
    private val live: Live,
    private val themes: () -> List<ThemeName>,
    /** Opens the microphone. `closed` is called if it closes by itself, as the car's does when the car goes. */
    private val listenTo: (Mic, closed: () -> Unit) -> Ears,
    /** Says something, and returns when that's over: false when it wasn't said to its end. */
    private val say: suspend (String) -> Boolean,
    /** Lets the driver hear how far it is. `withMusic` when what they hear next is the music they asked for. */
    private val sound: (Cue, withMusic: Boolean) -> Unit,
    private val carryOut: suspend (Command, Talk) -> Outcome,
    private val remember: (Did) -> Unit,
    /** How often it lets the driver hear that it is still at it. */
    private val tickMs: Long = TICK_MS,
) {
    constructor(app: App) : this(app, Speaker(app))

    private constructor(app: App, speaker: Speaker) : this(
        scope = app.scope,
        live = app.live,
        themes = app::themeNames,
        listenTo = { mic, closed ->
            speaker.prepare()
            Dictation.open(app, mic, closed) { app.live.level.tryEmit(it) }
        },
        say = { speaker.say(it) },
        sound = app.cues::play,
        carryOut = Errands(app)::carryOut,
        remember = Recent(app, app.scope, app.live)::add,
    )

    /** The one under way, which alone may show anything. */
    private var exchange: Exchange? = null
    private var job: Job? = null

    init {
        scope.launch {
            live.state.map { it.voice.phase == Phase.WORKING }.distinctUntilChanged().collectLatest { isWorking ->
                while (isWorking) {
                    delay(tickMs)
                    // Gemini can be heard itself, and would hear this.
                    if (exchange?.geminiHears != true) sound(Cue.WORKING, false)
                }
            }
        }
    }

    /** Listens to [mic] for a fresh command, dropping whatever was under way. */
    fun listen(mic: Mic) = begin(Exchange(mic), Voice(Phase.LISTENING)) { run(null) }

    /** Does [said] as though it had been said; [mic] is for the questions that may follow. */
    fun say(said: String, mic: Mic) = begin(Exchange(mic), Voice(Phase.WORKING, heard = said)) { run(said) }

    /** Tells the driver of what became of [asked], which they no longer wait for, once nothing else is going on. */
    private fun announce(asked: Asked, outcome: Outcome) = scope.launch {
        live.state.first { it.voice.phase == Phase.IDLE }
        val told = outcome.copy(text = "${asked.label}: ${outcome.text}")
        begin(Exchange { throw CantDo("There is nothing to ask") }.also { it.asked = asked }, Voice(Phase.SPEAKING, text = told.text, command = asked)) { end(told) }
    }

    /** Answers the open question. Does nothing when there is none. */
    fun answer(text: String) {
        exchange?.answer(text)
    }

    /** The driver has said all there is to say. */
    fun finish() {
        exchange?.finish()
    }

    /**
     * The voice button. While this listens it was all the driver had to say, and nothing else ever ends that; while a question or an outcome is read out they
     * have heard enough of it, and answer; while something better than what the phone heard is waited for, that will do; while Gemini hears them, it is over. False when it is for a fresh command.
     */
    fun press(): Boolean = exchange?.press() == true

    /** Drops what is under way, at once and silently. */
    fun cancel() {
        exchange = null
        job?.cancel()
        live.change { it.copy(voice = Voice()) }
    }

    private fun begin(next: Exchange, first: Voice, body: suspend Exchange.() -> Unit) {
        var before = job
        exchange = next
        before?.cancel()
        val starting = scope.launch(start = CoroutineStart.LAZY) {
            // The microphone and the recogniser are for one at a time, so the last one has to have let go of them.
            withContext(NonCancellable) { before?.join() }
            // Or each would hold on to all that came before it, recordings included.
            before = null
            // It may have been dropped while it waited.
            ensureActive()
            next.body()
            if (exchange === next) cancel()
        }
        // Known before it shows or starts: either runs others at once, who may drop it before this returns.
        job = starting
        live.change { it.copy(voice = first) }
        starting.start()
    }

    private inner class Exchange(private val mic: Mic) : Talk {
        override var asked: Asked? = null

        /** The last thing the driver said. */
        private var heard = ""
        override var recording: ByteArray? = null
            private set
        private var ears: Ears? = null

        /** The driver has said that this was all. The last words may still be on their way. */
        private var isHeard = false

        /** What the driver says is for Gemini to hear from now on. */
        var geminiHears = false
            private set

        /** The question or the outcome, while it is read out and needn't be heard to its end; or something else that a press ends. */
        private var reading: Job? = null

        /** Where a tapped answer to the open question goes. */
        private var tapped: CompletableDeferred<String>? = null

        suspend fun run(said: String?) {
            val outcome = try {
                attempt { carryOut(understand(said), this) }
            } finally {
                ears?.close()
                ears = null
            }
            if (outcome.isOver) record(outcome)
            end(outcome)
        }

        suspend fun end(outcome: Outcome) {
            if (outcome.isSaid) {
                show(Voice(Phase.SPEAKING, heard, text = outcome.text, command = asked))
                readOut(outcome.text)
            }
            show(Voice(if (outcome.isDone) Phase.DONE else Phase.FAILED, heard, text = outcome.text, command = asked))
            val kind = asked?.kind
            if (outcome.isDone && outcome.isOver && !outcome.isSaid && kind !in HEARD_ANYWAY) sound(Cue.DONE, kind in PLAYED)
            delay(glance(outcome.text))
        }

        fun answer(text: String) {
            tapped?.complete(text)
        }

        fun finish() {
            val ears = ears ?: return
            // Pressed again before the last words are there, it is no news.
            if (!isHeard) sound(Cue.HEARD, false)
            isHeard = true
            ears.finish()
        }

        fun press(): Boolean {
            val reading = reading
            when {
                geminiHears -> cancel()
                ears != null -> finish()
                reading != null -> reading.cancel()
                else -> return false
            }
            return true
        }

        private fun open(): Ears = listenTo(mic, ::closed).also { ears = it }

        /** The microphone has closed by itself, as when the car goes. Gemini would go on, and hear nobody. */
        private fun closed() {
            if (!geminiHears) ears?.finish() else if (exchange === this) cancel()
        }

        private suspend fun understand(said: String?): Command {
            heard = said ?: Command.likelier(hear(prompt = null, options = emptyList(), orGemini = true))
            if (Answers.isStop(heard)) throw CantDo(STOPPED)
            val command = Command.parse(heard, themes())
            if (command == Command.Help) return orClaude(Command.parse(ask(MENU, emptyList(), orGemini = true), themes()))
            return orClaude(command)
        }

        /** What none of the fixed phrases fits is for Claude to make sense of. */
        private fun orClaude(command: Command) = if (command == Command.Unknown) Command.Ask(heard, isQuestion = false) else command

        /** The one place where what went wrong becomes words. */
        private suspend fun attempt(doing: suspend () -> Outcome): Outcome = try {
            doing()
        } catch (e: CancellationException) {
            throw e
        } catch (e: CantDo) {
            Log.w(TAG, "Couldn't do it: ${e.message}", e)
            Outcome(e.message, isSaid = true, isDone = false)
        } catch (e: Exception) {
            Log.e(TAG, "This is a mistake in the app", e)
            Outcome("Something went wrong, and I couldn't do that.", isSaid = true, isDone = false)
        }

        /** What was never understood isn't something that was asked for. */
        private fun record(outcome: Outcome) {
            val asked = asked ?: return
            remember(Did(asked.kind, asked.label, asked.subject, outcome.record, outcome.isDone, System.currentTimeMillis()))
        }

        override fun working(text: String) = show(Voice(Phase.WORKING, heard, text = text, command = asked))

        override suspend fun tell(text: String) {
            speak(text)
            working(text)
        }

        private suspend fun speak(text: String) {
            show(Voice(Phase.SPEAKING, heard, text = text, command = asked))
            say(text)
        }

        override suspend fun ask(question: String, options: List<String>) = ask(question, options, orGemini = false)

        private suspend fun ask(question: String, options: List<String>, orGemini: Boolean): String =
            checkNotNull(answerTo(question, options, orGemini, mustBeHeard = false)).also { if (Answers.isStop(it)) throw CantDo(STOPPED) }

        override suspend fun agreed(question: String): Boolean {
            for (asking in listOf(question, "Was that a yes or a no?")) {
                val answer = try {
                    // A yes to what wasn't read out was said to someone else, on the phone perhaps.
                    answerTo(asking, listOf("Yes", "No"), orGemini = false, mustBeHeard = true) ?: return false
                } catch (e: CantDo) {
                    Log.i(TAG, "No answer: ${e.message}")
                    ""
                }
                when (Answers.answer(answer)) {
                    Answers.Answer.YES -> return true
                    Answers.Answer.NO -> return false
                    Answers.Answer.UNCLEAR -> Unit
                }
            }
            return false
        }

        override suspend fun surely(doing: suspend () -> Outcome): Outcome {
            val asked = asked
            val ending = scope.async { attempt(doing) }
            val outcome = try {
                withTimeoutOrNull(PATIENCE_MS) { ending.await() }
            } finally {
                if (!ending.isCompleted) scope.launch {
                    val after = ending.await()
                    record(after)
                    if (!after.isDone && asked != null) announce(asked, after)
                }
            }
            return outcome ?: Outcome("On its way.", isOver = false)
        }

        override suspend fun <T : Any> unlessPressed(doing: suspend () -> T?): T? = coroutineScope {
            val waiting = async { doing() }
            reading = waiting
            try {
                waiting.await()
            } catch (e: CancellationException) {
                // All of this is over, or only the waiting.
                ensureActive()
                null
            } finally {
                reading = null
            }
        }

        override fun passOn(to: OutputStream, all: Boolean) {
            geminiHears = true
            (ears ?: open()).passOn(to, all)
        }

        /**
         * Reads [question] out, then listens. A tap answers it at any moment, and ends either. Null when it [mustBeHeard]
         * and couldn't be said to its end, as during a call.
         */
        private suspend fun answerTo(question: String, options: List<String>, orGemini: Boolean, mustBeHeard: Boolean): String? = coroutineScope {
            val tap = CompletableDeferred<String>().also { tapped = it }
            val spoken = async {
                show(Voice(Phase.SPEAKING, heard, prompt = question, text = question, options = options, command = asked))
                if (mustBeHeard) {
                    if (!say(question)) return@async null
                } else {
                    readOut(question)
                }
                hear(question, options, orGemini)
            }
            try {
                select {
                    tap.onAwait { it.also { recording = null } }
                    spoken.onAwait { it }
                }
            } finally {
                tapped = null
                spoken.cancel()
            }
        }?.also { heard = it }

        /** Returns early when [press] cuts it short. */
        private suspend fun readOut(text: String) = coroutineScope {
            val saying = launch { say(text) }
            reading = saying
            try {
                saying.join()
            } finally {
                reading = null
            }
        }

        /**
         * The driver's next words. With [orGemini], what is meant for Gemini goes on being recorded, for Gemini to hear that and what follows itself.
         */
        private suspend fun hear(prompt: String?, options: List<String>, orGemini: Boolean): String {
            fun showHeard(words: String) = show(Voice(Phase.LISTENING, words, prompt, text = prompt.orEmpty(), options = options, command = asked))
            showHeard("")
            isHeard = false
            val opened = open()
            // After a question they know that it is their turn, and a quick "yes" would be lost under it.
            if (prompt == null) sound(Cue.LISTENING, false)
            try {
                return opened.words(::showHeard).also {
                    recording = opened.recording()
                    geminiHears = orGemini && Command.parse(it, themes()) is Command.Gemini
                }
            } finally {
                if (!geminiHears) {
                    opened.close()
                    ears = null
                }
            }
        }

        private fun show(voice: Voice) {
            if (exchange === this) live.change { it.copy(voice = voice) }
        }
    }

    internal companion object {
        private const val TAG = "Conversation"
        private const val STOPPED = "Okay, never mind."

        /** These play by the time they are done. */
        private val PLAYED = setOf(Kind.MUSIC, Kind.BIBLE)

        /** A call rings, and Gemini has just been talking. */
        private val HEARD_ANYWAY = setOf(Kind.CALL, Kind.GEMINI)

        /** Most things are done sooner, and then there is none. NewPipe can need half a minute. */
        private const val TICK_MS = 4_000L

        /** How long the driver is kept waiting for what gets done without them. */
        private const val PATIENCE_MS = 3_000L
        private const val MENU = "I can play something, show your playlists, play a Bible verse, make a call, send a message, navigate, open or close the map, take a note, start a T3 thread, stop an alarm, " +
            "change the theme, ask Claude, or get Gemini. Which one?"

        /** How long an outcome stays up: about as long as it takes to read. */
        fun glance(text: String): Long = (2_500L + (text.length - 40) * 45L).coerceIn(2_500L, 6_000L)
    }
}
