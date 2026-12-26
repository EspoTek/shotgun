package com.espotek.shotgun.voice

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull
import java.util.Locale

/** Says things to the driver, over quieter music. One at a time. Main thread only. */
internal class Speaker(private val context: Context) {

    private val audio = context.getSystemService(AudioManager::class.java)
    private val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANT)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
        .setAudioAttributes(attributes)
        // Something else needs the driver's ears (a call, another assistant): stop talking. A navigation
        // prompt only ducks this, and it carries on.
        .setOnAudioFocusChangeListener { change ->
            if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) saying?.over?.complete(false)
        }
        .build()

    /** What is being said, and how that ends: true when it was said to the end. */
    private class Utterance(val id: String, val over: CompletableDeferred<Boolean> = CompletableDeferred())

    /** The engine reports from a thread of its own. */
    @Volatile private var saying: Utterance? = null
    private var said = 0

    private inner class Engine {
        val isReady = CompletableDeferred<Boolean>()
        val tts = TextToSpeech(context) { status -> isReady.complete(status == TextToSpeech.SUCCESS) }
        var isSet = false
    }

    private var engine: Engine? = null

    /** Starts the engine, which takes it up to a second, so that it is there by the time there is something to say. */
    fun prepare() {
        if (engine == null) engine = Engine()
    }

    /**
     * Says [text], and returns when that's over: false when it was cut off, or couldn't be said at all. Nothing is
     * said during a phone call. Cancelled, it is silent at once.
     */
    suspend fun say(text: String): Boolean {
        // An engine whose app was updated or fell over since the last time is gone for good, and only says so when used.
        repeat(2) {
            val tts = started() ?: return false
            if (audio.mode != AudioManager.MODE_NORMAL || audio.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
                Log.i(TAG, "Not saying it: a call is in progress, or the sound is taken")
                return false
            }
            val utterance = Utterance("${++said}")
            saying = utterance
            var ended = false
            try {
                if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, utterance.id) == TextToSpeech.SUCCESS) {
                    ended = withTimeoutOrNull(LONGEST_MS + text.length * LONGEST_MS_A_LETTER) { utterance.over.await() } ?: false
                    return ended
                }
            } finally {
                saying = null
                if (!ended) tts.stop()
                audio.abandonAudioFocusRequest(focus)
            }
            Log.w(TAG, "The speech engine has gone")
            drop()
        }
        return false
    }

    private suspend fun started(): TextToSpeech? {
        prepare()
        val engine = checkNotNull(engine)
        if (withTimeoutOrNull(START_MS) { engine.isReady.await() } != true) {
            Log.w(TAG, "The speech engine didn't start")
            drop()
            return null
        }
        if (!engine.isSet) {
            engine.tts.language = Locale.getDefault()
            engine.tts.setAudioAttributes(attributes)
            engine.tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String) = Unit
                override fun onDone(utteranceId: String) = ended(utteranceId, true)
                override fun onStop(utteranceId: String, interrupted: Boolean) = ended(utteranceId, false)
                override fun onError(utteranceId: String, errorCode: Int) = ended(utteranceId, false)

                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String) = ended(utteranceId, false)
            })
            engine.isSet = true
        }
        return engine.tts
    }

    private fun ended(id: String, wholly: Boolean) {
        saying?.takeIf { it.id == id }?.over?.complete(wholly)
    }

    private fun drop() {
        engine?.tts?.shutdown()
        engine = null
    }

    private companion object {
        const val TAG = "Speaker"
        const val START_MS = 5_000L

        /** Far more than it takes. An engine that dies in the middle of a sentence never says that it's over. */
        const val LONGEST_MS = 8_000L
        const val LONGEST_MS_A_LETTER = 150L
    }
}
