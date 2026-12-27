package net.prototux.aare.audio

import net.prototux.aare.aap.channels.MicrophoneChannel

fun interface MicHandle {
    fun close()
}

/**
 * Lends out the car's microphone, to one listener at a time: a new one takes it over. Always 16 kHz mono
 * 16-bit PCM, whatever the car sends.
 */
class MicRouter(private val carMic: () -> MicrophoneChannel?, private val voiceSession: (Boolean) -> Unit) {
    private class Client(val sink: (ByteArray, Int, Int) -> Unit, val onStopped: () -> Unit)

    @Volatile private var client: Client? = null
    private var rate = 16_000
    private var channels = 1

    /** Null when the car has no microphone, or hasn't opened its channel. [sink] is called on the reader thread. */
    // Synchronized: the car answers on the reader thread while listeners open and close on others.
    @Synchronized
    fun open(sink: (ByteArray, Int, Int) -> Unit, onStopped: () -> Unit): MicHandle? {
        val mic = carMic()?.takeIf { it.opened } ?: return null
        val before = client
        val now = Client(sink, onStopped)
        client = now
        before?.onStopped?.invoke()
        mic.config?.let { rate = it.samplingRate; channels = it.numberOfChannels }
        if (before == null) mic.openMic()
        voiceSession(true)
        return MicHandle { close(now) }
    }

    @Synchronized
    private fun close(which: Client) {
        if (client !== which) return
        client = null
        // Even before the car answered: otherwise it stays open once the answer comes.
        carMic()?.closeMic()
        voiceSession(false)
    }

    /** PCM from the car (reader thread). */
    fun onCarMic(data: ByteArray, offset: Int, length: Int) {
        val now = client ?: return
        if (rate == 16_000 && channels == 1) return now.sink(data, offset, length)
        val out = downmixResample(data, offset, length, rate, channels)
        now.sink(out, 0, out.size)
    }

    /** The car answered (reader thread). */
    fun onCarMicOpened(ok: Boolean) {
        if (!ok) shutdown()
    }

    /** Whoever listens hears the end. */
    @Synchronized
    fun shutdown() {
        val was = client ?: return
        client = null
        voiceSession(false)
        was.onStopped()
    }

    companion object {
        /** Converts 16-bit PCM at any rate/channel count to 16 kHz mono (linear interpolation). */
        fun downmixResample(data: ByteArray, offset: Int, length: Int, rate: Int, channels: Int): ByteArray {
            val frames = length / (2 * channels)
            val outFrames = (frames.toLong() * 16_000 / rate).toInt()
            val out = ByteArray(outFrames * 2)
            fun sample(frame: Int): Int {
                var sum = 0
                for (ch in 0 until channels) {
                    val i = offset + (frame * channels + ch) * 2
                    sum += ((data[i].toInt() and 0xff) or (data[i + 1].toInt() shl 8)).toShort().toInt()
                }
                return sum / channels
            }
            for (o in 0 until outFrames) {
                val pos = o.toDouble() * rate / 16_000
                val i0 = pos.toInt().coerceAtMost(frames - 1)
                val i1 = (i0 + 1).coerceAtMost(frames - 1)
                val v = (sample(i0) + (sample(i1) - sample(i0)) * (pos - i0)).toInt()
                out[o * 2] = v.toByte()
                out[o * 2 + 1] = (v shr 8).toByte()
            }
            return out
        }
    }
}
