package com.espotek.shotgun.voice

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder.AudioSource
import com.espotek.shotgun.CantDo

/**
 * The phone's own microphone. Recorded as plain [AudioSource.MIC]: what records as VOICE_RECOGNITION hears
 * [com.espotek.shotgun.router.VoiceFeed] while that runs, which is this very recording.
 */
class PhoneMic(private val context: Context) : Mic {

    override fun open(): Mic.Recording {
        if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            throw CantDo("On your phone, open Shotgun's settings and let it use the microphone.")
        }
        val smallest = AudioRecord.getMinBufferSize(Mic.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val record = try {
            AudioRecord.Builder()
                .setContext(context)
                .setAudioSource(AudioSource.MIC)
                .setAudioFormat(
                    AudioFormat.Builder().setSampleRate(Mic.RATE).setChannelMask(AudioFormat.CHANNEL_IN_MONO).setEncoding(AudioFormat.ENCODING_PCM_16BIT).build(),
                )
                .setBufferSizeInBytes(maxOf(smallest, Mic.RATE))
                .build()
        } catch (e: UnsupportedOperationException) {
            throw CantDo("I can't use your phone's microphone right now.", e)
        }
        record.startRecording()
        if (record.recordingState != AudioRecord.RECORDSTATE_RECORDING) {
            record.release()
            throw CantDo("Something else is using your phone's microphone.")
        }
        return PhoneRecording(record)
    }

    private class PhoneRecording(private val record: AudioRecord) : Mic.Recording {
        private val reading = Any()
        @Volatile private var isClosed = false

        override fun read(buffer: ByteArray): Int = synchronized(reading) {
            if (isClosed) return -1
            val read = record.read(buffer, 0, buffer.size)
            // Below zero when Android took the microphone away.
            if (isClosed || read < 0) -1 else read
        }

        @Synchronized
        override fun close() {
            if (isClosed) return
            isClosed = true
            // Ends the read under way. Released during one, it would take the app down with it.
            record.stop()
            synchronized(reading) { record.release() }
        }
    }
}
