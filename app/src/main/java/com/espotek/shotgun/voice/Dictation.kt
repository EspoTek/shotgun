package com.espotek.shotgun.voice

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Log
import com.espotek.shotgun.CantDo
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.channels.SendChannel
import kotlinx.coroutines.withTimeoutOrNull
import java.io.OutputStream
import kotlin.concurrent.thread

/**
 * One stretch of listening: a microphone, open from [open] until [close], whose recording is piped into the
 * phone's speech recogniser ([RecognizerIntent.EXTRA_AUDIO_SOURCE]). Main thread only.
 */
internal class Dictation private constructor(
    private val context: Context,
    private val recording: Mic.Recording,
    private val focus: AudioFocusRequest,
    private val closed: () -> Unit,
    private val level: (Float) -> Unit,
) : Ears {
    private val tape = Tape()
    private var isFinished = false
    private var isClosed = false

    /** The recogniser's, while it is one that is wanted: what it hears, and what happens to it. */
    private var hearing: Tape.Listener? = null
    private var events: SendChannel<Event>? = null

    private sealed interface Event {
        data object Ready : Event
        data object Speaks : Event
        /** For now: there may be more. */
        data object Pauses : Event
        data class Partial(val text: String) : Event
        /** What was said up to a pause, for good. */
        data class Segment(val text: String) : Event
        data object Finished : Event
        /** The recogniser is done, with an [error] or without. */
        data class Over(val error: Int?) : Event
    }

    /** From where the driver stopped talking until after they started again, in pieces of the [tape]. */
    private val pauses = ArrayList<IntRange>()

    private fun record() {
        val buffer = ByteArray(PIECE)
        val meter = LevelMeter(Mic.RATE)
        try {
            while (true) {
                val read = recording.read(buffer)
                if (read < 0) break
                tape.add(buffer.copyOf(read))
                meter.add(buffer, read, level)
            }
        } finally {
            recording.close()
            tape.end()
            level(0f)
            context.mainExecutor.execute { if (!isClosed) closed() }
        }
    }

    override suspend fun words(partial: (String) -> Unit): String {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) throw CantDo("Your phone has no speech recognition.")
        try {
            // What is said meanwhile isn't lost: the recording is under way.
            if (!FrontActivity.comeIfNeeded(context)) {
                throw CantDo(
                    if (Settings.canDrawOverlays(context)) "Your phone won't let me listen. Open Shotgun on it, then press the button again."
                    else "I can't hear you while your phone is locked. On your phone, open Shotgun's settings and let it display over other apps.",
                )
            }
            val heard = Heard()
            var fruitless = 0
            while (true) {
                val before = heard.segments.size
                val from = SystemClock.elapsedRealtime()
                val over = recognize(heard, partial)
                if (isFinished) {
                    return heard.all().ifBlank { throw failure(over?.error ?: SpeechRecognizer.ERROR_NO_MATCH) }
                }
                // Only the driver ends this. Whatever made the recogniser stop, another takes over where it was.
                Log.w(TAG, "The recogniser stopped by itself: ${over ?: "it never started"}")
                heard.partial = ""
                fruitless = if (heard.segments.size > before || SystemClock.elapsedRealtime() - from > FRUITLESS_MS) 0 else fruitless + 1
                if (fruitless == TRIES) throw if (over?.error == null) CantDo("Speech recognition didn't start. Press the button again.") else failure(over.error)
            }
        } finally {
            FrontActivity.leave()
        }
    }

    private class Heard {
        val segments = ArrayList<String>()
        var partial = ""

        /** The piece of the tape that comes after the last segment. */
        var from = 0

        fun all() = (segments + partial).map { it.trim() }.filter { it.isNotEmpty() }.joinToString(" ")
    }

    /**
     * Adds what is said to [heard] until the recogniser is done, and returns how that came: with [finish], or by itself. Null when it never
     * started, which Android's now and then doesn't, and never says so (seen on Android 14, about once in sixty times).
     */
    private suspend fun recognize(heard: Heard, partial: (String) -> Unit): Event.Over? {
        val (source, sink) = ParcelFileDescriptor.createPipe()
        val hearing = tape.playTo(ParcelFileDescriptor.AutoCloseOutputStream(sink), heard.from)
        this.hearing = hearing
        // The end of the pipe is what tells it that this was all.
        if (isFinished) hearing.stop()
        val happened = Channel<Event>(Channel.UNLIMITED)
        val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
        try {
            recognizer.setRecognitionListener(Reports(happened))
            recognizer.startListening(request(source))
            when (val first = withTimeoutOrNull(READY_MS) { happened.receive() }) {
                null -> return null
                is Event.Over -> return first
                else -> Unit
            }
            events = happened
            var until = if (isFinished) SystemClock.elapsedRealtime() + ANSWER_MS else null
            var quietFrom: Int? = null
            while (true) {
                val event = when (val end = until) {
                    null -> happened.receive()
                    // Out of time: what it has said so far is all there will be.
                    else -> withTimeoutOrNull(end - SystemClock.elapsedRealtime()) { happened.receive() } ?: Event.Over(null)
                }
                when (event) {
                    Event.Ready -> Unit
                    Event.Speaks -> {
                        quietFrom?.let { pauses += it until tape.size }
                        quietFrom = null
                    }
                    // It says so about a second late.
                    Event.Pauses -> quietFrom = maxOf(0, tape.size - LATE)
                    is Event.Partial -> heard.partial = event.text
                    is Event.Segment -> {
                        // Google's reports some as their last partial result and then as an empty one (seen on a Pixel 5, Android 14).
                        heard.segments += event.text.ifBlank { heard.partial }
                        heard.partial = ""
                        heard.from = tape.size
                    }
                    Event.Finished -> until = SystemClock.elapsedRealtime() + ANSWER_MS
                    is Event.Over -> return event
                }
                if (event is Event.Partial || event is Event.Segment) partial(heard.all())
            }
        } finally {
            events = null
            recognizer.destroy()
            hearing.stop()
            source.close()
        }
    }

    private fun request(source: ParcelFileDescriptor) = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        // Until the recording ends, which is when the driver says so: a pause only ends a segment.
        .putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_AUDIO_SOURCE)
        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, source)
        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1)
        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT)
        .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, Mic.RATE)

    private fun failure(error: Int): CantDo {
        Log.w(TAG, "The recogniser failed: $error")
        return CantDo(
            when (error) {
                SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> NOTHING_HEARD
                SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "On your phone, open Shotgun's settings and let it use the microphone."
                SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "I can't understand you without the internet."
                else -> "Speech recognition failed. Press the button again."
            },
        )
    }

    private class Reports(private val to: SendChannel<Event>) : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) = tell(Event.Ready)
        override fun onBeginningOfSpeech() = tell(Event.Speaks)
        override fun onPartialResults(partialResults: Bundle?) = partialResults.best().let { if (it.isNotBlank()) tell(Event.Partial(it)) }
        override fun onEndOfSpeech() = tell(Event.Pauses)
        override fun onSegmentResults(segmentResults: Bundle) = tell(Event.Segment(segmentResults.best()))
        override fun onEndOfSegmentedSession() = tell(Event.Over(null))
        override fun onError(error: Int) = tell(Event.Over(error))

        /** From a recogniser that knows nothing of segments: the next one goes on from here. */
        override fun onResults(results: Bundle?) {
            tell(Event.Segment(results.best()))
            tell(Event.Over(null))
        }
        override fun onRmsChanged(rmsdB: Float) = Unit
        override fun onBufferReceived(buffer: ByteArray?) = Unit
        override fun onEvent(eventType: Int, params: Bundle?) = Unit

        private fun tell(event: Event) {
            to.trySend(event)
        }

        /** "" for an empty one, which is an answer it does give. */
        private fun Bundle?.best(): String = this?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
    }

    override fun finish() {
        isFinished = true
        hearing?.stop()
        events?.trySend(Event.Finished)
    }

    override fun passOn(to: OutputStream, all: Boolean) {
        tape.playTo(to, if (all) 0 else tape.size, pauses)
    }

    override fun recording() = tape.wav()

    override fun close() {
        isClosed = true
        recording.close()
        context.getSystemService(AudioManager::class.java).abandonAudioFocusRequest(focus)
    }

    companion object {
        private const val TAG = "Dictation"
        private const val NOTHING_HEARD = "I didn't catch that."

        /** 20 ms. */
        private const val PIECE = Mic.RATE / 50 * 2

        /** In pieces: a second. */
        private const val LATE = 50

        /** A recogniser that is gone sooner than this, with nothing to show for it, [TRIES] times in a row, isn't going to work. */
        private const val FRUITLESS_MS = 5_000L
        private const val TRIES = 3

        /** The recogniser is ready in a fraction of a second, or two when Android has to start it first. */
        private const val READY_MS = 3_000L

        /** How long it may take over the last of it, with a poor connection. */
        private const val ANSWER_MS = 8_000L

        /**
         * Opens [mic] and records at once. [closed] is called if the microphone closes without [close], as the car's does when
         * the car goes. [level] is told how loud it is, on a thread of its own.
         */
        fun open(context: Context, mic: Mic, closed: () -> Unit, level: (Float) -> Unit): Dictation {
            val audio = context.getSystemService(AudioManager::class.java)
            val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE)
                .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .build()
            // Refused during a call, say. Listening goes ahead all the same, with whatever sound there is.
            audio.requestAudioFocus(focus)
            val recording = try {
                mic.open()
            } catch (e: CantDo) {
                audio.abandonAudioFocusRequest(focus)
                throw e
            }
            return Dictation(context, recording, focus, closed, level).also { thread(name = "mic", isDaemon = true) { it.record() } }
        }
    }
}
