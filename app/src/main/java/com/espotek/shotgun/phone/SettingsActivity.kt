package com.espotek.shotgun.phone

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.PersistableBundle
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.view.WindowInsets
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.R
import com.espotek.shotgun.app
import com.espotek.shotgun.stage.Hang
import com.espotek.shotgun.themes.Theme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import net.prototux.aare.DiagAapLog
import net.prototux.aare.transport.wireless.CarCompanion
import net.prototux.aare.transport.wireless.WirelessConnector
import rikka.shizuku.Shizuku
import rikka.shizuku.ShizukuProvider
import java.io.File
import android.provider.Settings as AndroidSettings

/**
 * The app's settings: assets/settings/index.html, with what only an activity can do for it. Also where a theme's .zip that is opened in
 * another app arrives. It is offered to the owner first: a theme presses the app's buttons and sees what is said, so it is theirs to trust.
 */
class SettingsActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var page: SettingsPage

    /** The file another app opened with this one. */
    var offered: Uri? = null
        private set

    /** What the picture being picked is for: its theme and its knob. Kept, because Android may end the app while the picker is open. */
    private var pictureFor: Array<String>? = null

    private val permission = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        // Refused without a word means Android no longer asks, and only its own settings can change it.
        if (answers.any { (name, allowed) -> !allowed && !shouldShowRequestPermissionRationale(name) }) openAppInfo()
    }
    private val picture = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val (theme, knob) = pictureFor ?: return@registerForActivityResult
        pictureFor = null
        if (result.resultCode == Activity.RESULT_OK) result.data?.data?.let { page.setPicture(theme, knob, it) }
    }
    private val themeFile = registerForActivityResult(ActivityResultContracts.OpenDocument()) { file -> if (file != null) page.add(file) }

    private val shizukuAnswered = Shizuku.OnRequestPermissionResultListener { _, _ -> page.look() }
    private val shizukuStarted = Shizuku.OnBinderReceivedListener { page.look() }
    private val shizukuStopped = Shizuku.OnBinderDeadListener { page.look() }

    /** What draws the page is gone, and nobody was looking. */
    private var isBlank = false

    /** A theme's tile may have been what crashed or hung it, and would again: from then on they are only names and colours. */
    private var plainTiles = false

    private val back = OnBackInvokedCallback { page.tell("back", JsonPrimitive(true)) }
    private var catchesBack = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        pictureFor = savedInstanceState?.getStringArray(PICTURE_FOR)
        plainTiles = savedInstanceState?.getBoolean(PLAIN_TILES) == true
        web = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                // For the themes in their tiles.
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                // A theme isn't resized in the car either. The page is told the owner's text size and sees to its own.
                textZoom = 100
            }
            setBackgroundColor(getColor(R.color.settings_ground))
            webViewClient = Client()
            // A tile that never stops hangs this page with it. What follows is as after a crash.
            webViewRenderProcessClient = Hang { plainTiles = true }
        }
        val root = FrameLayout(this).apply { addView(web) }
        setContentView(root)
        page = SettingsPage(this, web)
        root.setOnApplyWindowInsetsListener { view, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            val keyboard = insets.getInsets(WindowInsets.Type.ime()).bottom
            view.setPadding(bars.left, 0, bars.right, keyboard)
            val density = resources.displayMetrics.density
            page.tell("window", buildJsonObject {
                put("top", bars.top / density)
                put("bottom", if (keyboard > 0) 0f else bars.bottom / density)
                put("text", resources.configuration.fontScale)
            })
            WindowInsets.CONSUMED
        }
        Shizuku.addRequestPermissionResultListener(shizukuAnswered)
        Shizuku.addBinderReceivedListener(shizukuStarted)
        Shizuku.addBinderDeadListener(shizukuStopped)
        web.loadUrl(SettingsServer.ORIGIN + if (plainTiles) "/?plain" else "/")
        if (savedInstanceState == null) arrived(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        arrived(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putStringArray(PICTURE_FOR, pictureFor)
        outState.putBoolean(PLAIN_TILES, plainTiles)
    }

    override fun onStart() {
        super.onStart()
        if (isBlank) recreate() else web.onResume()
    }

    override fun onResume() {
        super.onResume()
        page.look()
    }

    override fun onStop() {
        web.onPause()
        super.onStop()
    }

    override fun onDestroy() {
        Shizuku.removeRequestPermissionResultListener(shizukuAnswered)
        Shizuku.removeBinderReceivedListener(shizukuStarted)
        Shizuku.removeBinderDeadListener(shizukuStopped)
        page.close()
        (web.parent as FrameLayout).removeView(web)
        web.destroy()
        super.onDestroy()
    }

    private fun arrived(intent: Intent) {
        intent.getStringExtra(PART)?.let { page.tell("open", JsonPrimitive(it)) }
        if (intent.action == Intent.ACTION_VIEW) {
            val file = intent.data ?: return
            try {
                page.tell("offer", JsonPrimitive(nameOf(file)))
                offered = file
            } catch (_: SecurityException) {
                // The other app opened it without letting this one read it.
                page.tell("failed", JsonPrimitive("I'm not allowed to read that file. Save it on the phone, then add it here."))
            }
        }
    }

    private fun nameOf(file: Uri): String =
        contentResolver.query(file, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null }
            ?: file.lastPathSegment.orEmpty()

    // --- what the page asks for

    /** Back closes what is open on top of the page, instead of leaving. */
    fun catchBack(on: Boolean) {
        if (on == catchesBack) return
        catchesBack = on
        if (on) onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, back)
        else onBackInvokedDispatcher.unregisterOnBackInvokedCallback(back)
    }

    fun pickPicture(theme: String, knob: String) {
        pictureFor = arrayOf(theme, knob)
        picture.launch(Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"))
    }

    /** Some apps give a .zip no better type than the last one. */
    fun pickTheme() = themeFile.launch(arrayOf("application/zip", "application/x-zip-compressed", "application/octet-stream"))

    suspend fun share(theme: Theme) {
        val file = File(cacheDir, "shared/${theme.id}.zip")
        withContext(Dispatchers.IO) {
            file.parentFile!!.mkdirs()
            file.outputStream().use { app.themes.export(theme.id, it) }
        }
        val address = FileProvider.getUriForFile(this, "$packageName.shared", file)
        val send = Intent(Intent.ACTION_SEND).setType("application/zip").putExtra(Intent.EXTRA_STREAM, address).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        // The chooser reads the file's name from here.
        send.clipData = ClipData.newRawUri(theme.manifest.name, address)
        go(Intent.createChooser(send, getString(R.string.share_theme, theme.manifest.name)))
    }

    /** Marked as a secret, so that neither Android nor a keyboard shows it. */
    fun copySecret(name: String, secret: String) {
        val clip = ClipData.newPlainText(name, secret)
        clip.description.extras = PersistableBundle().apply { putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true) }
        getSystemService(ClipboardManager::class.java).setPrimaryClip(clip)
    }

    /** Opens the one place where [what] is allowed, or changed. */
    fun allow(what: String) {
        val permits = Permits(this)
        when (what) {
            "microphone" -> if (permits.microphone) openAppInfo() else permission.launch(arrayOf(Manifest.permission.RECORD_AUDIO))
            "notifications" ->
                if (permits.notifications) go(Intent(AndroidSettings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(AndroidSettings.EXTRA_APP_PACKAGE, packageName))
                else permission.launch(arrayOf(Manifest.permission.POST_NOTIFICATIONS))
            "notificationAccess" -> go(
                Intent(AndroidSettings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                    .putExtra(AndroidSettings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, permits.listener.flattenToString()),
            )
            "overApps" -> go(Intent(AndroidSettings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            "shizuku" -> when (permits.shizuku) {
                Permits.ShizukuIs.MISSING -> go(Intent(Intent.ACTION_VIEW, Uri.parse("https://shizuku.rikka.app/")))
                // Once refused for good it no longer asks, and is where that is changed.
                Permits.ShizukuIs.REFUSING ->
                    if (Shizuku.shouldShowRequestPermissionRationale()) openApp(ShizukuProvider.MANAGER_APPLICATION_ID) else Shizuku.requestPermission(0)
                Permits.ShizukuIs.OFF, Permits.ShizukuIs.READY -> openApp(ShizukuProvider.MANAGER_APPLICATION_ID)
            }
            "calls" -> if (permits.calls) openAppInfo() else permission.launch(Permits.CALLS)
            "nearby" -> if (permits.nearby) openAppInfo() else permission.launch(Permits.NEARBY)
            "car" -> if (permits.nearby) addCar() else permission.launch(Permits.NEARBY)
            // Where an app is switched off, or removed.
            "rival" -> go(Intent(AndroidSettings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${permits.rival ?: return}")))
            "appInfo" -> openAppInfo()
            else -> error("The settings page asked to allow \"$what\", which there is none of.")
        }
    }

    /** Android's own question, whether this app may have the car. It has to be paired with the phone already. */
    private fun addCar() {
        val car = WirelessConnector(this, DiagAapLog).findHeadUnits().firstOrNull() ?: throw CantDo("No car with wireless Android Auto is paired with this phone. Pair it in Bluetooth settings first.")
        CarCompanion.associate(this, car.address, onPending = { ask -> startIntentSender(ask, null, 0, 0, 0) }) { isDone, why ->
            if (!isDone) page.tell("failed", JsonPrimitive("Android didn't add the car: $why"))
            page.look()
        }
    }

    private fun openAppInfo() = go(Intent(AndroidSettings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))

    private fun openApp(packageName: String) = go(packageManager.getLaunchIntentForPackage(packageName) ?: throw CantDo("It isn't on this phone any more."))

    private fun go(to: Intent) = try {
        startActivity(to)
    } catch (e: ActivityNotFoundException) {
        throw CantDo("Nothing on this phone can open that.", e)
    }

    private inner class Client : WebViewClient() {
        private val server = SettingsServer(app)

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) = server.answer(request)

        /** The page never leaves: whatever opens another app goes through [allow]. */
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

        /** One process draws every WebView of the app, so a theme in the car can take this one down with it. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            plainTiles = plainTiles || detail.didCrash()
            // While nobody looks, Android closed it to make room, and would again.
            if (lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) recreate() else isBlank = true
            return true
        }
    }

    companion object {
        private const val PICTURE_FOR = "pictureFor"
        private const val PLAIN_TILES = "plainTiles"
        private const val PART = "part"

        /** [part] is one of the page's: `themes`, `buttons`, `car`, `permits`, `accounts` or `say`. Null opens it at the top. */
        fun open(context: Context, part: String? = null) = context.startActivity(Intent(context, SettingsActivity::class.java).putExtra(PART, part))
    }
}
