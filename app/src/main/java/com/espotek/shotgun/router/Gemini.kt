package com.espotek.shotgun.router

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaRecorder.AudioSource
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.provider.Settings
import com.espotek.shotgun.CantDo
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull
import java.io.OutputStream

private const val OPEN_MS = 5_000L

/** How long Gemini may do nothing before it counts as finished: not listening yet, working on an answer, and after one. */
private const val LISTEN_MS = 6_000L
private const val ANSWER_MS = 12_000L
private const val DONE_MS = 2_000L

/** The longest it may hold the microphone. */
private const val TALK_MS = 180_000L

/**
 * Hands the driver over to Gemini, the phone's assistant, until it is finished. No app can send it
 * words, so [passOn] is given somewhere to put the driver's voice, from the "Gemini" that got us here
 * on, and Gemini hears that as its microphone (see [VoiceFeed]). What it says goes to the car like any sound.
 */
suspend fun talkToGemini(context: Context, passOn: (OutputStream) -> Unit, show: (String) -> Unit) {
    if (!Settings.canDrawOverlays(context)) throw CantDo("On your phone, open Shotgun's settings and let it open Gemini.")
    val feed = VoiceFeed.connect(context)
    try {
        val (hears, sink) = ParcelFileDescriptor.createPipe()
        val voice = ParcelFileDescriptor.AutoCloseOutputStream(sink)
        try {
            hears.use(feed::start)
            passOn(voice)
        } catch (e: CantDo) {
            voice.close()
            throw e
        }
        open(context)
        withTimeoutOrNull(TALK_MS) { untilFinished(feed, context.getSystemService(AudioManager::class.java), show) }
    } finally {
        feed.close()
    }
}

private suspend fun open(context: Context) {
    val opened = CompletableDeferred<Boolean>()
    GeminiActivity.opened = opened
    context.startActivity(Intent(context, GeminiActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    try {
        if (withTimeoutOrNull(OPEN_MS) { opened.await() } != true) throw CantDo("Gemini didn't open.")
    } finally {
        GeminiActivity.opened = null
    }
}

/** Gemini doesn't say how it's getting on, but Android says when a voice is listened for and when an assistant speaks. */
private suspend fun untilFinished(feed: VoiceFeed, audio: AudioManager, show: (String) -> Unit) {
    var heard = false
    var shown = ""
    var patience = LISTEN_MS
    var busyAt = SystemClock.elapsedRealtime()
    while (SystemClock.elapsedRealtime() - busyAt < patience) {
        if (feed.isLost) throw CantDo("Shizuku stopped, so Gemini can't hear you.")
        val listening = audio.activeRecordingConfigurations.any { it.clientAudioSource == AudioSource.VOICE_RECOGNITION }
        val speaking = audio.activePlaybackConfigurations.any { it.audioAttributes.usage == AudioAttributes.USAGE_ASSISTANT }
        if (listening || speaking) {
            busyAt = SystemClock.elapsedRealtime()
            heard = heard || listening
            patience = if (listening) ANSWER_MS else DONE_MS
            val now = if (listening) "Listening…" else "Speaking…"
            if (now != shown) show(now)
            shown = now
        }
        delay(200)
    }
    if (!heard) throw CantDo("Gemini didn't listen.")
}

/** Only the activity in front may call up the assistant, so this is one with nothing on it. */
class GeminiActivity : Activity() {
    private var asked = false

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        if (hasFocus && !asked) {
            asked = true
            // Null when it came too late, and nobody is waiting for Gemini any more.
            val opened = opened ?: return finish()
            // As holding the power button does. Without it, Gemini opens for typing.
            val shown = showAssist(Bundle().apply { putInt("invocation_type", POWER_BUTTON) })
            opened.complete(shown)
            if (!shown) finish()
        } else if (!hasFocus && asked) {
            finish()
        }
    }

    companion object {
        private const val POWER_BUTTON = 6
        internal var opened: CompletableDeferred<Boolean>? = null
    }
}
