package net.prototux.aare.audio

import android.annotation.SuppressLint
import android.app.Application
import android.content.AttributionSource
import android.content.pm.ApplicationInfo
import android.content.Context
import android.content.ContextWrapper
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTimestamp
import android.media.MediaRecorder
import android.os.Binder
import android.os.Build
import android.os.HandlerThread
import android.os.Looper
import android.os.Parcel
import android.os.ParcelFileDescriptor
import android.os.Process
import android.system.Os
import android.util.Log
import androidx.annotation.RequiresApi
import net.prototux.aare.privileged.HelperCaller
import net.prototux.aare.privileged.HelperInput
import net.prototux.aare.privileged.HiddenApi
import java.io.FileOutputStream
import kotlin.system.exitProcess

/**
 * Runs in a separate process that Shizuku starts with adb (shell) rights, which may record the
 * "remote submix": everything the phone plays, navigation voice included. While it is recorded
 * the phone itself goes quiet, as it does with Android Auto. This is how scrcpy captures audio.
 *
 * Capture is Android 12+ only (the recording must be attributed to the shell, which needs
 * AudioRecord's setContext). The car's mic for the phone's apps (startMicInjection) records
 * nothing and needs Android 10.
 */
class ShellAudioService : IShellAudio.Stub {
    private val context: Context?
    /** The only uid served ([HelperCaller]). */
    private val appUid: Int

    constructor() : this(null)

    /** Shizuku passes a Context (made for AARE's package) when the service has this constructor. */
    constructor(context: Context?) : this(context, HelperCaller.ofShizuku(context))

    /** [appUid]: AARE's, which the root helper ([SuAudioMain]) looks up from the package it is given. */
    constructor(context: Context?, appUid: Int) {
        this.context = context
        this.appUid = appUid
    }

    override fun onTransact(code: Int, data: Parcel, reply: Parcel?, flags: Int): Boolean {
        HelperCaller.enforce(code, appUid, TAG)
        return super.onTransact(code, data, reply, flags)
    }

    /** An audio policy stream (startPolicy): the policy's recorder, pumped into a pipe. */
    private class PolicyStream(val handle: AudioPolicyCapture.Handle) {
        @Volatile var open = true
        var pump: Thread? = null
    }
    private val policies = HashMap<Int, PolicyStream>()
    private val policyLooper: Looper by lazy { HandlerThread("aare-shell-policy").apply { start() }.looper }

    override fun startPolicy(key: Int, sampleRate: Int, channels: Int, usages: IntArray, volume: Int): ParcelFileDescriptor? = asShell {
        // Only the car's channels: never a call's sound, whoever asks.
        if (!HelperInput.policyUsages(usages) || !HelperInput.pcm(sampleRate, channels) || !HelperInput.policyVolume(volume)) {
            lastFailure = "refused: usages ${usages.contentToString()}, $sampleRate Hz, $channels channels, volume $volume"
            Log.w(TAG, "audio policy $lastFailure")
            return@asShell null
        }
        try {
            openPolicy(key, sampleRate, channels, usages, volume)
        } catch (e: Throwable) {
            Log.w(TAG, "audio policy as the shell failed", e)
            lastFailure = describeFailure(e)
            null
        }
    }

    @Volatile private var lastFailure: String? = null

    override fun lastFailure(): String? = lastFailure

    /** [startPolicy], throwing when the system refuses. Run as the process itself (see [asShell]). */
    internal fun openPolicy(key: Int, sampleRate: Int, channels: Int, usages: IntArray, volume: Int = AudioPolicyCapture.VOLUME_AS_IS): ParcelFileDescriptor = synchronized(policies) {
        stopPolicyLocked(key)
        val ctx = ShellContext(context ?: systemContext())
        val handle = AudioPolicyCapture.open(ctx, shellAudioManager(ctx), usages, sampleRate, channels, policyLooper, recordContext = ctx, volume = volume)
        val stream = PolicyStream(handle)
        val (read, write) = ParcelFileDescriptor.createPipe()
        val chunk = sampleRate / 50 * channels * 2
        stream.pump = Thread({
            pump(handle.record, write, chunk) { stream.open }
            // As for the remote submix: a policy nobody reads keeps its sound off the phone's
            // speaker for good, so it goes with its reader.
            if (stream.open) synchronized(policies) {
                if (policies[key] === stream) { Log.i(TAG, "policy $key pipe closed; stopping"); stopPolicyLocked(key) }
            }
        }, "aare-shell-policy-$key").apply { start() }
        policies[key] = stream
        read
    }

    override fun stopPolicy(key: Int) = asShell { synchronized(policies) { stopPolicyLocked(key) } }

    /**
     * Runs [block] as this process (the shell), not as the AARE call that brought us here: the
     * audio policy checks MODIFY_AUDIO_ROUTING with checkCallingOrSelfPermission, which would
     * otherwise check AARE's uid and refuse.
     */
    private inline fun <T> asShell(block: () -> T): T {
        val id = Binder.clearCallingIdentity()
        try { return block() } finally { Binder.restoreCallingIdentity(id) }
    }

    private fun stopPolicyLocked(key: Int) {
        val s = policies.remove(key) ?: return
        s.open = false
        runCatching { s.handle.record.stop() }
        s.pump?.takeIf { it !== Thread.currentThread() }?.join(500)
        s.handle.close()
    }

    /**
     * Copies [r] into [write] while [open]. The audio server hands over sound in bursts as big as
     * the record buffer, so a pump that wakes late loses a burst: heard as crackle in the car,
     * with no gap on the car's side. Hence audio priority, and a log line whenever sound got lost.
     */
    @SuppressLint("NewApi") // frameSizeInBytes is Android 10; the capture only starts from Android 12 on
    private fun pump(r: AudioRecord, write: ParcelFileDescriptor, chunk: Int, open: () -> Boolean) {
        runCatching { Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO) }
            .onFailure { Log.w(TAG, "no audio priority for the capture", it) }
        val frameBytes = r.format.frameSizeInBytes
        val ts = AudioTimestamp()
        var read = 0L
        var lost = 0L
        var checkedAt = 0L
        val buf = ByteArray(chunk)
        FileOutputStream(write.fileDescriptor).use { out ->
            try {
                while (open()) {
                    val n = r.read(buf, 0, buf.size)
                    if (n < 0) break
                    if (n > 0) out.write(buf, 0, n)
                    read += n / frameBytes
                    // Captured by the server but never read, beyond what the buffer holds: lost.
                    val now = System.nanoTime()
                    if (now - checkedAt > 2_000_000_000L && r.getTimestamp(ts, AudioTimestamp.TIMEBASE_MONOTONIC) == AudioRecord.SUCCESS) {
                        checkedAt = now
                        val missing = ts.framePosition - read - r.bufferSizeInFrames
                        if (missing > lost + chunk / frameBytes) {
                            Log.w(TAG, "capture lost ${(missing - lost) * 1000 / r.sampleRate} ms of sound (buffer ${r.bufferSizeInFrames * 1000 / r.sampleRate} ms)")
                            lost = missing
                        }
                    }
                }
            } catch (_: Exception) {
                // AARE closed its end of the pipe
            }
        }
        write.close()
    }

    /** An AudioManager that speaks for the shell, as the uid holding MODIFY_AUDIO_ROUTING. */
    @SuppressLint("PrivateApi")
    private fun shellAudioManager(ctx: Context): AudioManager = runCatching {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) HiddenApi.exempt("Landroid/media/AudioManager;")
        AudioManager::class.java.getConstructor(Context::class.java).newInstance(ctx)
    }.getOrElse { ctx.getSystemService(AudioManager::class.java) }

    override fun destroy() {
        synchronized(policies) { policies.keys.toList().forEach(::stopPolicyLocked) }
        exitProcess(0)
    }

    /** The system context of this (app_process) process. */
    internal fun systemContext(): Context = helperSystemContext()

    private companion object {
        const val TAG = "AareShellAudio"
    }
}

/** The system context of a helper (app_process) process. */
@SuppressLint("PrivateApi")
internal fun helperSystemContext(): Context {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) HiddenApi.exempt("Landroid/app/ActivityThread;")
    val at = Class.forName("android.app.ActivityThread")
    val thread = at.getMethod("currentActivityThread").invoke(null) ?: at.getMethod("systemMain").invoke(null)
    return at.getMethod("getSystemContext").invoke(thread) as Context
}

/** The root cause of [e], for the connection log: reflection wraps the system's refusal. */
internal fun describeFailure(e: Throwable): String {
    val root = generateSequence(e) { it.cause }.last()
    return "${root.javaClass.simpleName}: ${root.message}"
}

internal const val SHELL_PACKAGE = "com.android.shell"
private const val SHELL_UID = 2000

/**
 * Makes this helper process (root's or Shizuku's, run as the shell) report `com.android.shell` as
 * its application, the way scrcpy does: what Android builds without a context of ours (the audio
 * policy's recorder, AttributionSource.myAttributionSource) takes the process's package, otherwise
 * "android" (root's) or AARE's (Shizuku's), which Android 16's audio server refuses for the shell
 * uid ("invalid attr ... uid: 2000 ... packageName: ...").
 */
@SuppressLint("PrivateApi", "DiscouragedPrivateApi")
internal fun actAsShellApp(systemContext: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
        HiddenApi.exempt("Landroid/app/ActivityThread", "Landroid/content/ContextWrapper;")
    val at = Class.forName("android.app.ActivityThread")
    val thread = at.getMethod("currentActivityThread").invoke(null) ?: return
    val bindData = Class.forName("android.app.ActivityThread\$AppBindData")
    val data = bindData.getDeclaredConstructor().apply { isAccessible = true }.newInstance()
    bindData.getDeclaredField("appInfo").apply { isAccessible = true }
        .set(data, ApplicationInfo().apply { packageName = SHELL_PACKAGE; uid = SHELL_UID })
    at.getDeclaredField("mBoundApplication").apply { isAccessible = true }.set(thread, data)
    val app = Application()
    ContextWrapper::class.java.getDeclaredMethod("attachBaseContext", Context::class.java).apply { isAccessible = true }
        .invoke(app, ShellContext(systemContext))
    at.getDeclaredField("mInitialApplication").apply { isAccessible = true }.set(thread, app)
}

/** A context that says "the shell", so what the helper records or plays is attributed to the uid running it. */
class ShellContext(base: Context) : ContextWrapper(base) {
    override fun getPackageName() = SHELL_PACKAGE
    override fun getOpPackageName() = SHELL_PACKAGE
    override fun getApplicationContext(): Context = this
    @RequiresApi(Build.VERSION_CODES.S) // the framework asks for it from Android 12 only
    override fun getAttributionSource(): AttributionSource =
        AttributionSource.Builder(Process.myUid()).setPackageName(SHELL_PACKAGE).build()
}
