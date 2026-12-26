package com.espotek.shotgun.router

import android.annotation.SuppressLint
import android.content.AttributionSource
import android.content.ComponentName
import android.content.Context
import android.content.ContextWrapper
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecordingConfiguration
import android.media.AudioTrack
import android.media.MediaRecorder.AudioSource
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.os.Process
import android.os.RemoteException
import com.espotek.shotgun.BuildConfig
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.voice.Mic
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull
import rikka.shizuku.Shizuku
import java.util.concurrent.ExecutionException
import java.util.concurrent.FutureTask
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread
import kotlin.system.exitProcess

/** 20 ms of what a [Mic] records. */
private const val CHUNK = Mic.RATE / 50 * 2

private const val CONNECT_MS = 8_000L

/**
 * Lets the voice assistant hear what this app has recorded. Android keeps that for the phone's own
 * parts and for adb, so it is done by [VoiceFeedService], which Shizuku runs with adb's rights.
 */
class VoiceFeed private constructor(private val args: Shizuku.UserServiceArgs, private val connection: Connection, private val service: IVoiceFeed) {

    private class Connection : ServiceConnection {
        val binder = CompletableDeferred<IBinder>()
        @Volatile var isLost = false

        override fun onServiceConnected(name: ComponentName, binder: IBinder) {
            this.binder.complete(binder)
        }

        override fun onServiceDisconnected(name: ComponentName) {
            isLost = true
        }
    }

    /** It ended by itself, so nothing hears the driver any more. */
    val isLost get() = connection.isLost

    /** Whatever listens for a voice hears [pcm] until [close]. */
    fun start(pcm: ParcelFileDescriptor) = try {
        service.start(pcm)
    } catch (e: IllegalStateException) {
        throw CantDo("Your phone won't let me pass that to Gemini.", e)
    } catch (e: RemoteException) {
        throw CantDo("Shizuku stopped, so Gemini can't hear you.", e)
    }

    /** The microphone is itself again. */
    fun close() = Shizuku.unbindUserService(args, connection, true)

    companion object {
        fun isRunning() = Shizuku.pingBinder()

        fun isGranted() = isRunning() && Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED

        /** Main thread only. */
        suspend fun connect(context: Context): VoiceFeed {
            if (!isRunning()) throw CantDo("Shizuku isn't running on your phone, so Gemini can't hear you.")
            if (!isGranted()) throw CantDo("On your phone, open Shotgun's settings and let it talk to Gemini.")
            val args = Shizuku.UserServiceArgs(ComponentName(context, VoiceFeedService::class.java))
                .processNameSuffix("voice").tag("voice").daemon(false).version(BuildConfig.VERSION_CODE)
            val connection = Connection()
            Shizuku.bindUserService(args, connection)
            var feed: VoiceFeed? = null
            try {
                val binder = withTimeoutOrNull(CONNECT_MS) { connection.binder.await() } ?: throw CantDo("Shizuku didn't answer, so Gemini can't hear you.")
                return VoiceFeed(args, connection, IVoiceFeed.Stub.asInterface(binder)).also { feed = it }
            } finally {
                // Cancelled while it was starting, too: nothing else would ever stop it.
                if (feed == null) Shizuku.unbindUserService(args, connection, true)
            }
        }
    }
}

/**
 * Runs as the shell, not as this app. Registers an audio policy, which is how Android itself puts one
 * app's sound in another's recording, for recordings made to recognise a voice.
 *
 * The first recording gets everything there is, from the start: the driver spoke before the assistant
 * was open. Later ones, for what the driver says next, get only what is said from then on.
 */
@SuppressLint("PrivateApi", "DiscouragedPrivateApi", "WrongConstant")
class VoiceFeedService(context: Context) : IVoiceFeed.Stub() {

    /** The policy is registered in the shell's name, which has the right to. */
    private val shell = object : ContextWrapper(context) {
        override fun getPackageName() = SHELL
        override fun getOpPackageName() = SHELL
        override fun getAttributionSource() = AttributionSource.Builder(Process.myUid()).setPackageName(SHELL).build()
        override fun getApplicationContext() = this
    }
    private val audio = AudioManager::class.java.getDeclaredConstructor(Context::class.java).apply { isAccessible = true }.newInstance(shell)
    private val handler = Handler(HandlerThread("voice-feed").apply { start() }.looper)

    private val waiting = LinkedBlockingQueue<ByteArray>()
    @Volatile private var listening = false
    private var listenedBefore = false

    private val recordings = object : AudioManager.AudioRecordingCallback() {
        override fun onRecordingConfigChanged(configs: List<AudioRecordingConfiguration>) {
            val now = configs.any { it.clientAudioSource == AudioSource.VOICE_RECOGNITION }
            if (now && !listening) {
                if (listenedBefore) waiting.clear()
                listenedBefore = true
            }
            listening = now
        }
    }

    override fun start(pcm: ParcelFileDescriptor) {
        thread(name = "voice-feed-in", isDaemon = true) {
            ParcelFileDescriptor.AutoCloseInputStream(pcm).use { input ->
                while (true) {
                    val chunk = input.readNBytes(CHUNK)
                    if (chunk.isEmpty()) break
                    waiting.add(chunk)
                }
            }
        }
        // On its own thread, because on a call from the app Android checks the app's rights and not the shell's.
        val track = FutureTask {
            register().also {
                audio.registerAudioRecordingCallback(recordings, handler)
                it.play()
            }
        }
        handler.post(track)
        val out = try {
            track.get()
        } catch (e: ExecutionException) {
            // One of the few kinds that reach the app.
            throw IllegalStateException(e.cause.toString())
        }
        thread(name = "voice-feed-out", isDaemon = true) {
            // Silence in between keeps the recording on this instead of the microphone.
            val silence = ByteArray(CHUNK)
            while (true) {
                val chunk = (if (listening) waiting.poll() else null) ?: silence
                out.write(chunk, 0, chunk.size)
            }
        }
    }

    /** The policy goes when this process does. */
    override fun destroy() = exitProcess(0)

    /** Android's own classes for this aren't in the SDK. */
    private fun register(): AudioTrack {
        val rule = Class.forName("$POLICY.AudioMixingRule")
        val mix = Class.forName("$POLICY.AudioMix")
        val policy = Class.forName("$POLICY.AudioPolicy")
        val voice = AudioAttributes.Builder().also {
            it.javaClass.getMethod("setInternalCapturePreset", Int::class.java).invoke(it, AudioSource.VOICE_RECOGNITION)
        }.build()
        val rules = Class.forName("$POLICY.AudioMixingRule\$Builder").getConstructor().newInstance().run {
            javaClass.getMethod("addRule", AudioAttributes::class.java, Int::class.java).invoke(this, voice, RULE_MATCH_ATTRIBUTE_CAPTURE_PRESET)
            javaClass.getMethod("build").invoke(this)
        }
        val format = AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(Mic.RATE).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()
        val source = Class.forName("$POLICY.AudioMix\$Builder").getConstructor(rule).newInstance(rules).run {
            javaClass.getMethod("setFormat", AudioFormat::class.java).invoke(this, format)
            javaClass.getMethod("setRouteFlags", Int::class.java).invoke(this, ROUTE_FLAG_LOOP_BACK)
            javaClass.getMethod("build").invoke(this)
        }
        val registered = Class.forName("$POLICY.AudioPolicy\$Builder").getConstructor(Context::class.java).newInstance(shell).run {
            javaClass.getMethod("addMix", mix).invoke(this, source)
            javaClass.getMethod("setLooper", Looper::class.java).invoke(this, handler.looper)
            javaClass.getMethod("build").invoke(this)
        }
        val result = AudioManager::class.java.getMethod("registerAudioPolicy", policy).invoke(audio, registered)
        check(result == 0) { "registerAudioPolicy: $result" }
        // As AudioPolicy.createAudioTrackSource does, but in the shell's name: Android refuses one in this app's from here.
        val address = mix.getMethod("getRegistration").invoke(source) as String
        val intoRecordings = AudioAttributes.Builder().setUsage(USAGE_VIRTUAL_SOURCE).also {
            it.javaClass.getMethod("addTag", String::class.java).invoke(it, "addr=$address")
        }.build()
        return AudioTrack.Builder().setContext(shell).setAudioAttributes(intoRecordings).setAudioFormat(format).build()
    }

    private companion object {
        const val SHELL = "com.android.shell"
        const val POLICY = "android.media.audiopolicy"
        const val RULE_MATCH_ATTRIBUTE_CAPTURE_PRESET = 2
        const val ROUTE_FLAG_LOOP_BACK = 2
        const val USAGE_VIRTUAL_SOURCE = 15
    }
}
