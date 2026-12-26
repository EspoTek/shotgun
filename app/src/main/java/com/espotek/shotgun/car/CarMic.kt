package com.espotek.shotgun.car

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.os.RemoteException
import androidx.car.app.AppManager
import androidx.car.app.CarContext
import androidx.car.app.HostException
import androidx.car.app.media.OpenMicrophoneRequest
import androidx.car.app.media.OpenMicrophoneResponse
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.voice.Mic
import java.io.IOException

/**
 * The car's microphone. AARE hands it over only while it shows this app, as a pipe with 16 kHz sound in it.
 *
 * It asks for it as [androidx.car.app.media.CarAudioRecord] does, but not through that: refused, that one gives a
 * recording with nothing in it, which can't be told from a driver who said nothing, and it throws when it is read just
 * after another thread has closed it.
 */
internal class CarMic(private val car: () -> CarContext) : Mic {
    override fun open(): Mic.Recording {
        val car = car()
        if (car.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            throw CantDo("I'm not allowed to use the microphone. Open Shotgun on your phone and allow it.")
        }
        return CarRecording(car)
    }

    @SuppressLint("RestrictedApi")
    private class CarRecording(car: CarContext) : Mic.Recording {
        /** The car has stopped it, or whoever reads it has. */
        @Volatile private var over = false
        private val given: OpenMicrophoneResponse = try {
            car.getCarService(AppManager::class.java).openMicrophone(OpenMicrophoneRequest.Builder { over = true }.build())
        } catch (e: HostException) {
            throw CantDo(REFUSED, e)
        } ?: throw CantDo(REFUSED)
        private val sound = given.carMicrophoneInputStream

        override fun read(buffer: ByteArray): Int {
            if (over) return -1
            val read = try {
                sound.read(buffer)
            } catch (_: IOException) {
                // Closed on this side, or AARE went away in the middle of it.
                -1
            }
            if (read < 0) over = true
            return read
        }

        private var isClosed = false

        @Synchronized
        override fun close() {
            if (isClosed) return
            isClosed = true
            // When the car ended it, it knows.
            if (!over) tellCar()
            over = true
            // A read that is under way ends as the car closes its side.
            sound.close()
        }

        private fun tellCar() {
            try {
                given.carAudioCallback.onStopRecording()
            } catch (e: RuntimeException) {
                // How the library says that AARE is gone, and its microphone with it.
                if (e.cause !is RemoteException) throw e
            }
        }
    }

    private companion object {
        const val REFUSED = "The car didn't give me its microphone."
    }
}
