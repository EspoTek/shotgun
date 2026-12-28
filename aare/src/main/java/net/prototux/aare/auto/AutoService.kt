package net.prototux.aare.auto

import android.accessibilityservice.AccessibilityServiceInfo
import android.annotation.SuppressLint
import android.app.UiAutomation
import android.content.Context
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.os.HandlerThread
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import net.prototux.aare.audio.SHELL_PACKAGE
import net.prototux.aare.audio.ShellContext
import net.prototux.aare.privileged.HiddenApi
import net.prototux.aare.privileged.runFixed
import kotlin.system.exitProcess

/**
 * Runs as the shell, not as this app. Android Auto waits for a car on this phone only in its test mode, and that has to be started from the menu of its settings, each time.
 * So they are opened on a display that nobody sees, which counts as unlocked, and the menu is used there by what is written in it.
 *
 * It is switched off when there is no map: with it on, it takes the car for itself.
 */
@SuppressLint("PrivateApi", "SoonBlockedPrivateApi", "DiscouragedApi")
class AutoService(private val context: Context) : IAuto.Stub() {

    override fun start(): String? = try {
        val from = SystemClock.elapsedRealtime()
        isOn = true
        run("pm", "enable", AUTO)
        // It takes one car, once, and is left in pieces when that one went badly: from the beginning, then.
        run("am", "force-stop", AUTO)
        run("cmd", "notification", "allow_listener", "$AUTO/com.google.android.gearhead.notifications.SharedNotificationListenerManager\$ListenerService")
        hide()
        val display = HiddenDisplay(context).also { hidden = it }.id
        run("am", "start", "--display", "$display", "-n", "$AUTO/$AUTO.companion.settings.DefaultSettingsActivity")
        withEyes { eyes ->
            // Music starts when the driver says so.
            eyes.switchOff(display, text("settings_autoplay_media_title"))
            eyes.press(display, text("abc_action_menu_overflow_description"))
            eyes.press(display, text("menu_action_developer_head_unit_network_server"))
        }
        Log.i(TAG, "ready after ${SystemClock.elapsedRealtime() - from} ms")
        null
    } catch (e: Exception) {
        // Another process asks, which would hear nothing of where it went wrong.
        Log.w(TAG, "Android Auto didn't start", e)
        "Android Auto didn't start: $e"
    }

    /** Before it is, and until it is off for certain: a start that fails halfway leaves it on. */
    private var isOn = false

    /** It stays for as long as there is a map: Android Auto still says something on it afterwards, and Android's own SystemUI crashes when it is gone by then. */
    private var hidden: HiddenDisplay? = null

    private fun openWaze(): Int {
        val display = checkNotNull(hidden).id
        // Open search without giving Waze a destination link. It drops links when the phone is locked.
        run("am", "start", "--display", "$display", "-a", "android.intent.action.VIEW", "-p", WAZE_PACKAGE, "-d", "https://waze.com/ul")
        return display
    }

    @Synchronized
    override fun searchWaze(query: String): Array<String> {
        val display = openWaze()
        return withEyes { Waze(it, display).search(query) }
    }

    @Synchronized
    override fun goWaze(destination: String) = withEyes { Waze(it, checkNotNull(hidden).id).go(destination) }

    @Synchronized
    override fun stopWaze() {
        val display = openWaze()
        withEyes { Waze(it, display).stop() }
    }

    private fun hide() {
        hidden?.close()
        hidden = null
    }

    @Synchronized
    override fun stop() {
        hide()
        run("am", "force-stop", AUTO)
        run("pm", "disable-user", AUTO)
        isOn = false
    }

    /** The app is gone, and may have crashed with a map up. */
    override fun destroy() {
        if (isOn) stop()
        exitProcess(0)
    }

    private fun run(vararg command: String) {
        val ran = runFixed(command.toList(), 10_000)
        check(ran.ok) { "${command.take(2).joinToString(" ")}: ${ran.outcome}, ${ran.output}" }
    }

    /** What Android Auto itself calls it, in the phone's language. */
    private fun text(name: String): String {
        val its = context.packageManager.getResourcesForApplication(AUTO)
        val id = its.getIdentifier(name, "string", AUTO)
        check(id != 0) { "Android Auto has no $name" }
        return its.getString(id)
    }

    /** Reads what is on the displays, and presses it, as the tools for testing apps do. */
    private fun <T> withEyes(use: (UiAutomation) -> T): T {
        HiddenApi.exempt("Landroid/app/UiAutomation")
        val thread = HandlerThread("eyes").apply { start() }
        val connection = Class.forName("android.app.UiAutomationConnection").getDeclaredConstructor().newInstance()
        val eyes = UiAutomation::class.java.getDeclaredConstructor(Looper::class.java, Class.forName("android.app.IUiAutomationConnection")).apply { isAccessible = true }.newInstance(thread.looper, connection)
        UiAutomation::class.java.getDeclaredMethod("connect", Int::class.javaPrimitiveType).apply { isAccessible = true }.invoke(eyes, UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
        try {
            eyes.serviceInfo = eyes.serviceInfo.apply { flags = flags or AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS or AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS }
            return use(eyes)
        } finally {
            UiAutomation::class.java.getDeclaredMethod("disconnect").apply { isAccessible = true }.invoke(eyes)
            thread.quitSafely()
        }
    }

    /** The line or button on [display] that says [text], once it is there. */
    private fun UiAutomation.line(display: Int, text: String): AccessibilityNodeInfo {
        val until = SystemClock.elapsedRealtime() + THERE_MS
        while (SystemClock.elapsedRealtime() < until) {
            val found = windowsOnAllDisplays.get(display).orEmpty().firstNotNullOfOrNull { it.root?.find { node -> (node.text ?: node.contentDescription)?.toString() == text } }
            generateSequence(found) { it.parent }.firstOrNull { it.isClickable }?.let { return it }
            SystemClock.sleep(50)
        }
        error("Android Auto's settings don't show \"$text\"")
    }

    private fun UiAutomation.press(display: Int, text: String) = press(line(display, text), text)

    private fun press(line: AccessibilityNodeInfo, text: String) = check(line.performAction(AccessibilityNodeInfo.ACTION_CLICK)) { "Android Auto's \"$text\" can't be pressed" }

    private fun UiAutomation.switchOff(display: Int, text: String) {
        val line = line(display, text)
        val switch = checkNotNull(line.find { it.isCheckable }) { "Android Auto's \"$text\" isn't a switch" }
        if (switch.isChecked) press(line, text)
    }


    private class HiddenDisplay(context: Context) {
        private val nobody = ImageReader.newInstance(WIDTH, HEIGHT, PixelFormat.RGBA_8888, 2)
        private val display: VirtualDisplay

        init {
            HiddenApi.exempt("Landroid/hardware/display/DisplayManager;")
            val shell = ShellContext(context.createPackageContext(SHELL_PACKAGE, 0))
            val manager = DisplayManager::class.java.getDeclaredConstructor(Context::class.java).apply { isAccessible = true }.newInstance(shell)
            display = manager.createVirtualDisplay("Shotgun, hidden", WIDTH, HEIGHT, DPI, nobody.surface, FLAGS)
        }

        val id = display.display.displayId

        fun close() {
            display.release()
            nobody.close()
        }
    }

    private companion object {
        const val TAG = "AutoService"
        const val AUTO = "com.google.android.projection.gearhead"
        const val WIDTH = 720
        const val HEIGHT = 1280
        const val DPI = 240
        const val THERE_MS = 8_000L

        /** Public, a presentation, only its own content, trusted, in its own group, always unlocked, whatever the phone is. Most of these are the shell's alone. */
        const val FLAGS = 1 or 2 or 8 or (1 shl 10) or (1 shl 11) or (1 shl 12)
    }
}
