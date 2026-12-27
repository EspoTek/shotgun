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
        data class Partial(val text: String) : Event
        /** The driver has stopped talking, as it hears it, or says so with [finish]. */
        data object Ended : Event
        data object Finished : Event
        data class Result(val text: String) : Event
        data class Failed(val error: Int) : Event
    }

    /** The recognizer can be done with a short word before it has said what it was, so its end isn't the end of this. */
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

    override suspend fun words(partial: (String) -> Unit, enough: (text: String, isAll: Boolean) -> Boolean): String {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) throw CantDo("Your phone has no speech recognition.")
        try {
            // What is said meanwhile isn't lost: the recording is under way.
            if (!FrontActivity.comeIfNeeded(context)) {
                throw CantDo(
                    if (Settings.canDrawOverlays(context)) "Your phone won't let me listen. Open Shotgun on it, then press the button again."
                    else "I can't hear you while your phone is locked. On your phone, open Shotgun's settings and let it display over other apps.",
                )
            }
            val (source, sink) = ParcelFileDescriptor.createPipe()
            val hearing = tape.playTo(ParcelFileDescriptor.AutoCloseOutputStream(sink), all = true)
            this.hearing = hearing
            if (isFinished) hearing.stop()
            try {
                // Android's recogniser now and then never starts and never says so (seen on Android 14, about once in
                // sixty times). It is then started once more, on the same pipe, where what was said meanwhile waits.
                repeat(2) {
                    recognize(source, hearing, partial, enough)?.let { return it }
                    Log.w(TAG, "The recogniser didn't start")
                }
                throw CantDo("Speech recognition didn't start. Press the button again.")
            } finally {
                hearing.stop()
                source.close()
            }
        } finally {
            FrontActivity.leave()
        }
    }

    /** What was said, or null when the recogniser never started. */
    private suspend fun recognize(source: ParcelFileDescriptor, hearing: Tape.Listener, partial: (String) -> Unit, enough: (String, Boolean) -> Boolean): String? {
        val happened = Channel<Event>(Channel.UNLIMITED)
        val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
        try {
            recognizer.setRecognitionListener(Reports(happened))
            recognizer.startListening(request(source))
            if (withTimeoutOrNull(READY_MS) { happened.receive() }?.also { if (it is Event.Failed) throw failure(it.error) } == null) return null
            events = happened

            var heard = ""
            var isEnding = isFinished
            var until = SystemClock.elapsedRealtime() + if (isEnding) ANSWER_MS else LONGEST_MS
            while (true) {
                // Out of time: that was all of it, and if that was known already, there will be no answer.
                val event = withTimeoutOrNull(until - SystemClock.elapsedRealtime()) { happened.receive() } ?: if (isEnding) Event.Result("") else Event.Finished
                when (event) {
                    Event.Ready -> Unit
                    is Event.Partial -> {
                        heard = event.text
                        if (enough(heard, false)) return heard
                        partial(heard)
                    }
                    Event.Ended, Event.Finished -> if (!isEnding) {
                        isEnding = true
                        until = SystemClock.elapsedRealtime() + ANSWER_MS
                        // The end of the pipe is what tells it that this was all.
                        hearing.stop()
                        if (event == Event.Finished) recognizer.stopListening()
                    }
                    is Event.Result -> {
                        // Fed from an audio stream, Google's recognizer reports the finished transcript as its last partial
                        // result and then an empty one (seen on a Pixel 5, Android 14), so that partial is the answer then.
                        val text = event.text.ifBlank { heard }
                        if (text.isBlank()) throw CantDo(NOTHING_HEARD)
                        enough(text, true)
                        return text
                    }
                    is Event.Failed -> throw failure(event.error)
                }
            }
        } finally {
            events = null
            recognizer.destroy()
        }
    }

    private fun request(source: ParcelFileDescriptor) = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        // Any less cuts people off. Int, not Long: Google's recogniser takes a Long for nothing at all, and uses its own.
        .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500)
        .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000)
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
        override fun onPartialResults(partialResults: Bundle?) = partialResults.best().let { if (it.isNotBlank()) tell(Event.Partial(it)) }
        override fun onEndOfSpeech() = tell(Event.Ended)
        override fun onResults(results: Bundle?) = tell(Event.Result(results.best()))
        override fun onError(error: Int) = tell(Event.Failed(error))
        override fun onBeginningOfSpeech() = Unit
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
        tape.playTo(to, all)
    }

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
        private const val LONGEST_MS = 60_000L

        /** The recogniser is ready in a fraction of a second, or two when Android has to start it first. */
        private const val READY_MS = 3_000L

        /** How long it may take over what it heard once that is all, with a poor connection. */
        private const val ANSWER_MS = 8_000L

        /**
         * Opens [mic] and records at once. [closed] is called if the microphone closes without [close], as the car's does when its
         * button is pressed again. [level] is told how loud it is, on a thread of its own.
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
