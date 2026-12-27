package net.prototux.aare.launch

import android.content.Context
import android.util.Log
import android.view.Surface
import java.security.MessageDigest
import net.prototux.aare.privileged.HelperBinding
import net.prototux.aare.privileged.HelperTransport
import net.prototux.aare.privileged.Privileged
import net.prototux.aare.privileged.ShizukuHelper

/**
 * App-side connector to the privileged [LaunchHostService]: over Shizuku (a bound UserService) when
 * it's available, else root (the [LaunchMain] app_process helper, which hands its binder back by
 * a broadcast only this start's token opens, see [RootHandover]). One instance per launched app.
 *
 * One helper per [key]: Shizuku tells user services apart by their tag only, so two launchers with
 * the same key would share one helper, its display, and its end when one releases it. Hence a key
 * per launched app ([appKey]) and per media app's video ([videoKey]), as two of their screens are
 * live at once when the car goes from one to the other; [KEY_ASSISTANT] for the assistant bar,
 * which can open over a launched app, and [KEY_COMMAND] for the one-off fixed commands ([command]).
 * Root starts a process per launcher whatever the key.
 *
 * [onDeath] is called (on a binder thread) when the helper dies while connected, not after
 * [release]: the display is gone and every call fails. [connect] again starts a new one.
 *
 * [connect] blocks and must run off the main thread. A launched app's screen reaches its launcher
 * through a [LaunchSession], which makes every call on a worker.
 */
class AppLauncher(private val context: Context, private val key: String, private val onDeath: () -> Unit = {}) : LaunchHelper {
    private val lock = Any()
    /** The current binding; a new one for each connect after a release or a death. */
    @Volatile private var binding: HelperBinding<ILaunchHost>? = null
    /** [abandonConnect] was called: [connect] binds nothing more. Guarded by [lock]. */
    private var abandoned = false
    private val host: ILaunchHost? get() = binding?.current

    /**
     * Connects via Shizuku if available, else root. Blocks up to a few seconds; false if neither
     * works. Already connected: true at once.
     */
    override fun connect(): Boolean {
        val b = synchronized(lock) {
            if (abandoned) return false
            binding?.takeIf { it.currentState.let { s -> s == HelperBinding.State.BINDING || s == HelperBinding.State.BOUND } }
                ?: run {
                    // Released, dead or never made: a new helper (the old one is let go first, as it shares the tag).
                    binding?.release()
                    newBinding().also { binding = it }
                }
        }
        val h = b.connect(8_000)
        b.bindError?.let { Log.w(TAG, "Shizuku bind failed", it) }
        return h != null
    }

    private fun newBinding(): HelperBinding<ILaunchHost> {
        val name = helperName(key)
        val transport = ShizukuHelper(ShizukuHelper.args(context, LaunchHostService::class.java, name, tag = name), ILaunchHost.Stub::asInterface, remove = true)
        return HelperBinding(transport) {
            Log.w(TAG, "the $key helper died")
            onDeath()
        }
    }

    override val connected: Boolean get() = host != null

    /**
     * Create the display into [surface] and launch [pkg] on it. Returns the display id, or a
     * [LaunchCode]: no display too when the helper is gone or the call fails.
     */
    override fun start(surface: Surface, width: Int, height: Int, dpi: Int, pkg: String, uri: String?): Int =
        runCatching { host?.start(surface, width, height, dpi, pkg, uri) ?: LaunchCode.NO_DISPLAY }
            .onFailure { Log.w(TAG, "start", it) }.getOrDefault(LaunchCode.NO_DISPLAY)

    /** Keyboard on the car screen (parked) or on the phone (driving): see [ILaunchHost.keyboardInCar]. */
    override fun keyboardInCar(inCar: Boolean) { runCatching { host?.keyboardInCar(inCar) } }

    override fun resize(surface: Surface, width: Int, height: Int, dpi: Int) { runCatching { host?.resize(surface, width, height, dpi) } }
    override fun touch(downTime: Long, eventTime: Long, action: Int, x: Float, y: Float, pointerId: Int) {
        runCatching { host?.touch(downTime, eventTime, action, x, y, pointerId) }
    }
    override fun key(eventTime: Long, action: Int, keyCode: Int) { runCatching { host?.key(eventTime, action, keyCode) } }

    override fun endApp() { runCatching { host?.endApp() }.onFailure { Log.w(TAG, "endApp", it) } }

    /** Open [uri] in [pkg] on the launched app's display (see [ILaunchHost.view]). False if it couldn't. */
    override fun view(uri: String, pkg: String): Boolean =
        runCatching { host?.view(uri, pkg) == true }.onFailure { Log.w(TAG, "view", it) }.getOrDefault(false)

    /**
     * Lets go of a helper that is not bound yet, so a [connect] waiting for it returns false now,
     * and those that follow at once. A bound helper is left for [stop] and [unbind]. Any thread.
     */
    override fun abandonConnect() {
        synchronized(lock) {
            abandoned = true
            binding?.takeIf { it.currentState != HelperBinding.State.BOUND }?.also { binding = null }
        }?.release()
    }

    /**
     * Stops the display and lets the helper go; a late answer is then ignored. Idempotent, any thread.
     *
     * For a caller that waits for it (the fixed commands, the location switch). It takes the
     * binding before it stops, so nothing else reaches the helper meanwhile; [stop] then [unbind]
     * are the same two calls for a [LaunchSession], which keeps the others away by its queue and
     * must still have the helper to give up on a stop that hangs.
     */
    fun release() {
        val b = synchronized(lock) { binding.also { binding = null } } ?: return
        b.current?.let { h -> runCatching { h.stop() } }
        b.release()
    }

    /** [release]'s first half alone, for a caller that bounds its wait ([LaunchSession]): a helper that hangs keeps this waiting. */
    override fun stop() { runCatching { host?.stop() } }

    /** [release]'s second half alone: lets the helper go, its display stopped or not. Idempotent, any thread. */
    override fun unbind() {
        synchronized(lock) { binding.also { binding = null } }?.release()
    }

    companion object {
        private const val TAG = "AareAppLauncher"
        /** The key of the launched app [pkg]'s helper. */
        fun appKey(pkg: String) = "launch:$pkg"
        /** The longest part of a key kept readable in [helperName]; the hash tells longer ones apart. */
        internal const val NAME_LENGTH = 64
        /** The underscore and the hex digits [helperName] adds after a key that is not plain. */
        internal const val HASH_LENGTH = 9

        /**
         * The name of [key]'s helper, as its Shizuku tag and its process name's suffix: letters,
         * digits and underscores only. A key that is already one is its own name. Any other gets
         * a short hash of the whole key after it, as replacing alone would give a.b_c and a_b.c
         * one name, and so one helper. Distinct among the keys in use: the fixed plain ones and
         * those of [appKey] and [videoKey], not a plain key written to look like a hashed name.
         */
        internal fun helperName(key: String): String {
            require(key.isNotEmpty()) { "a helper needs a key" }
            val plain = key.map { if (it.isPlain()) it else '_' }.joinToString("")
            if (plain == key && key.length <= NAME_LENGTH) return key
            return plain.take(NAME_LENGTH) + "_" + shortHash(key)
        }

        // ASCII only: a process name takes no other letters.
        private fun Char.isPlain() = this in 'a'..'z' || this in 'A'..'Z' || this in '0'..'9' || this == '_'

        /** The same at each run, so an app keeps its helper's name. */
        private fun shortHash(text: String): String =
            MessageDigest.getInstance("SHA-256").digest(text.toByteArray(Charsets.UTF_8)).take(4).joinToString("") { "%02x".format(it) }
    }
}
