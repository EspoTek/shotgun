package com.espotek.shotgun.voice

import android.media.AudioAttributes
import android.media.AudioManager
import android.media.SoundPool
import android.os.SystemClock
import android.util.Log
import com.espotek.shotgun.App
import com.espotek.shotgun.themes.Sounds
import com.espotek.shotgun.themes.Theme
import kotlinx.coroutines.launch
import net.prototux.aare.car.VOICE_SILENCE_MS

/** What the driver can hear without a look at the screen: how far a command is, and what comes by itself. */
internal enum class Cue(val of: (Sounds) -> String?) {
    /** The microphone is open for a fresh command: talk. */
    LISTENING(Sounds::listening),

    /** That was all, and it is being done. */
    HEARD(Sounds::heard),

    /** It takes a while: nothing is stuck. */
    WORKING(Sounds::working),

    /** It is done, and nobody says so. */
    DONE(Sounds::done),

    /** A new message is on the car's screen. */
    MESSAGE(Sounds::message),

    /** The car is there, or back, and hears and is heard. */
    CONNECTED(Sounds::connected),
}

/**
 * Plays the sounds that the theme in use has for each [Cue], which may be none. Main thread only.
 *
 * The app does this and not the theme's page, as only the app can say what kind of sound it is. That decides which of the car's two channels it goes to. While a voice has the word
 * the owner's Pioneer takes no music at all, nor a sound of a page's, which counts as music. And a voice over a song that has just begun would cost the song its start.
 */
internal class Cues(private val app: App) {
    private val audio = app.getSystemService(AudioManager::class.java)
    private val asVoice = Player(AudioAttributes.USAGE_ASSISTANT)
    private val asMusic = Player(AudioAttributes.USAGE_MEDIA)

    init {
        app.scope.launch {
            app.themes.current.collect { theme ->
                asVoice.load(theme)
                asMusic.load(theme)
            }
        }
    }

    /**
     * Until then, by [SystemClock.elapsedRealtime], the car's channel for voices is sure to be open because of a sound from here, and what goes with the music wouldn't be heard. It closes up to half
     * a second later, but a voice that comes after that opens it again, and takes the song that has begun off.
     */
    private var voiceUntil = 0L

    /** [withMusic] when this is about music that has just begun. Nothing is heard during a phone call, as with [Speaker]. */
    fun play(cue: Cue, withMusic: Boolean) {
        if (audio.mode != AudioManager.MODE_NORMAL) return
        val now = SystemClock.elapsedRealtime()
        // As the car comes only its channel for voices is sure to be there.
        val isMusicOn = cue != Cue.CONNECTED && (withMusic || app.live.state.value.media?.playing == true)
        if (isMusicOn && now >= voiceUntil) return asMusic.play(cue)
        asVoice.play(cue)
        voiceUntil = now + VOICE_SILENCE_MS
    }

    private inner class Player(usage: Int) {
        private val pool = SoundPool.Builder()
            .setMaxStreams(1)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            .build()
            .apply { setOnLoadCompleteListener { _, id, status -> if (status != 0) Log.w(TAG, "${loaded.entries.find { it.value == id }?.key} isn't a sound that Android knows: $status") } }
        private var loaded = emptyMap<Cue, Int>()

        fun load(theme: Theme) {
            loaded.values.forEach(pool::unload)
            loaded = Cue.entries.mapNotNull { cue -> cue.of(theme.manifest.sounds)?.let { path -> cue to app.themes.openSound(theme, path).use { pool.load(it, 1) } } }.toMap()
        }

        fun play(cue: Cue) {
            val id = loaded[cue] ?: return
            if (pool.play(id, 1f, 1f, 1, 0, 1f) == 0) Log.w(TAG, "$cue couldn't be played")
        }
    }

    private companion object {
        const val TAG = "Cues"
    }
}
