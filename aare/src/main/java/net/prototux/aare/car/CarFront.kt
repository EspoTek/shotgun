package net.prototux.aare.car

import android.content.Context
import android.view.View
import kotlinx.coroutines.flow.Flow
import net.prototux.aare.audio.MicHandle

/** The app in front of all this: everything the car shows, and what its buttons do. Main thread. */
interface CarFront {
    /** What is on the car's screen, all of it, from now until [hide]. [window] is the context of a window there, and the view gets [width] pixels, as wide as they are high. */
    fun show(window: Context, width: Int, car: Car): View

    /** The car shows it, as of now. It can take its time: seven seconds, on the owner's first drive. */
    fun seen()

    /** The view [show] gave is gone from the screen. */
    fun hide()

    /** The wheel's voice button. */
    fun voiceButton()

    /** The wheel's button that ends a call, where it has one and doesn't see to that by itself. */
    fun endCallButton()

    /** The one that takes a call. */
    fun takeCallButton()

    /** The car's Home and Back buttons, where it has them. */
    fun homeButton()
    fun backButton()

    fun media(what: MediaButton)

    /** What is playing on the phone, for the car's own screen; null for nothing. */
    val playing: Flow<Playing?>

    /** The car's headlights, or whatever it goes by. */
    fun night(isNight: Boolean)
}

/** The [android.app.Application], which has the [CarFront]. */
interface HasCarFront {
    val carFront: CarFront
}

/** What the [CarFront] can ask of the car. */
interface Car {
    /**
     * The car's microphone, 16 kHz mono 16-bit, until closed. [sink] is called on another thread, and so is [onStopped], when the
     * car ends it. Null when it won't open.
     */
    fun openMicrophone(sink: (ByteArray, Int, Int) -> Unit, onStopped: () -> Unit): MicHandle?

    /**
     * Returns once the phone's voices, directions among them, go to the car. Android gives them to whoever asks first, and Google's Android Auto asks too
     * when it is switched on for the map: with that before this, the driver would hear neither. Never, in a car that has no channel for them.
     */
    suspend fun voicesAreHeard()

    /** Sees to it that a phone call goes through the car, which can take some seconds. False when it can't. */
    suspend fun callsThroughCar(): Boolean
}

/**
 * How long the car's channel for voices stays open once they are silent. Music that was on before is not heard until it closes: the owner's Pioneer has it wait. With the usual three seconds it came
 * back 3.5 s after the sound that ends a short command, and with this 1.5 s. No shorter: Google's voice pauses for up to 0.72 s between two sentences (2027-01-01), and the music mustn't come up in there.
 */
const val VOICE_SILENCE_MS = 1_000L

enum class MediaButton { PLAY, PAUSE, TOGGLE, NEXT, PREVIOUS }

data class Playing(val app: String, val title: String, val artist: String, val isPlaying: Boolean, val positionMs: Long, val durationMs: Long?)
