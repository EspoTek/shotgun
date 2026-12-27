package com.espotek.shotgun.car

import com.espotek.shotgun.CantDo
import com.espotek.shotgun.voice.Mic
import net.prototux.aare.car.Car
import java.io.IOException
import java.io.PipedInputStream
import java.io.PipedOutputStream

/** The car's microphone. */
internal class CarMic(private val car: () -> Car?) : Mic {
    private var recording: CarRecording? = null

    override fun open(): Mic.Recording {
        val car = car() ?: throw CantDo("The car isn't connected.")
        return CarRecording(car).also { recording = it }
    }

    /** As if the driver had said all there was to say: whoever reads it hears the end. False when nobody is listening. */
    fun hangUp(): Boolean {
        val open = recording?.takeIf { !it.isOver } ?: return false
        open.close()
        return true
    }

    /** What the car sends waits in a pipe until it is read. */
    private class CarRecording(car: Car) : Mic.Recording {
        private val sound = PipedInputStream(KEPT)
        private val into = PipedOutputStream(sound)

        @Volatile
        var isOver = false
            private set

        private val handle = car.openMicrophone(::heard, ::ended) ?: throw CantDo("The car didn't give me its microphone.")

        /** On the thread that reads from the car, which mustn't wait: a full pipe means that nobody has read for ten seconds. */
        private fun heard(data: ByteArray, offset: Int, length: Int) {
            if (isOver) return
            if (sound.available() + length > KEPT) return ended()
            try {
                into.write(data, offset, length)
                into.flush()
            } catch (_: IOException) {
                // Whoever read it has just gone.
                ended()
            }
        }

        private fun ended() {
            isOver = true
            into.close()
        }

        /** What was still in the pipe is read before it is over. */
        override fun read(buffer: ByteArray): Int = try {
            sound.read(buffer)
        } catch (e: IOException) {
            // The pipe says so when the thread that wrote to it has ended, as it does with the car.
            if (!isOver) throw e
            -1
        }

        /** The car's own, too, when it had stopped being heard before: it is only given back by this. */
        override fun close() {
            ended()
            handle.close()
        }
    }

    private companion object {
        /** Ten seconds. */
        const val KEPT = Mic.RATE * 2 * 10
    }
}
