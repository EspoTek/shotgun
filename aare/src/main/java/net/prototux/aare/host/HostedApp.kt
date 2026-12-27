package net.prototux.aare.host

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.location.Location
import android.net.Uri
import android.os.SystemClock
import android.widget.FrameLayout
import androidx.car.app.constraints.ConstraintManager
import androidx.car.app.navigation.model.Trip
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.platform.ComposeView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import net.prototux.aare.DiagLog
import net.prototux.aare.audio.MicHandle
import net.prototux.aare.ui.theme.CarTheme

/**
 * The car version of [packageName], an app of the phone's that has one made with Android's own library for that (androidx.car.app), in a view: what Android Auto
 * shows of it. The app draws its map straight onto the car's screen, and says what to lay over it. The phone can stay locked. Main thread only.
 */
@SuppressLint("ViewConstructor") // Never made from a layout file.
class HostedApp(context: Context, packageName: String, private val dpi: Int, private val onChange: (Is) -> Unit) : FrameLayout(context) {
    sealed interface Is {
        data object There : Is

        /** [why] in words for a log. */
        data class Gone(val why: String) : Is
    }

    /** Compose asks for these of the window, which here is no activity's. */
    private class Owner : LifecycleOwner, SavedStateRegistryOwner {
        private val saved = SavedStateRegistryController.create(this)
        override val lifecycle = LifecycleRegistry(this)
        override val savedStateRegistry: SavedStateRegistry get() = saved.savedStateRegistry

        init {
            saved.performRestore(null)
        }
    }

    private val owner = Owner()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val info = CarAppCatalog.query(context).firstOrNull { it.packageName == packageName && it.isNavigation }
        ?: throw IllegalStateException("$packageName has no car version")
    private var night by mutableStateOf(true)

    private val env = object : HostEnvironment {
        override val driving = false
        override val night get() = this@HostedApp.night
        override val screenWidthDp get() = width * 160 / dpi
        override val screenHeightDp get() = height * 160 / dpi
        override val densityDpi get() = dpi

        override fun contentLimit(type: Int) = when (type) {
            ConstraintManager.CONTENT_LIMIT_TYPE_ROUTE_LIST -> 3
            ConstraintManager.CONTENT_LIMIT_TYPE_PANE -> 4
            else -> 6
        }

        override fun toast(app: CarAppConnection, text: CharSequence, long: Boolean) = DiagLog.add("${info.label}: a message on the screen")
        override fun startCarApp(from: CarAppConnection, intent: Intent) = DiagLog.add("${info.label} wants to open another app: ${intent.action}")
        override fun finish(app: CarAppConnection) = onChange(Is.Gone("it closed itself"))
        override fun openMicrophone(app: CarAppConnection, sink: (ByteArray, Int, Int) -> Unit, onStopped: () -> Unit): MicHandle? = null
        override val carLocation: Location? = null
        override val carHeading: Float? = null
    }

    private val app = CarAppConnection(context, info, env)

    init {
        val icons = IconLoader(context, env)
        addView(ComposeView(context).apply { setContent { CarTheme(night) { CarAppScreen(app, env, icons) { DiagLog.add("${info.label}: $it") } } } })
        owner.lifecycle.currentState = Lifecycle.State.RESUMED
        scope.launch {
            var wasThere = false
            snapshotFlow { app.status to (app.template != null) }.collect { (status, hasTemplate) ->
                if (status == CarAppConnection.Status.FAILED) onChange(Is.Gone(app.error.orEmpty()))
                else if (hasTemplate && !wasThere) {
                    wasThere = true
                    onChange(Is.There)
                }
            }
        }
    }

    /** Compose looks for them from the top of the window down. */
    override fun onAttachedToWindow() {
        rootView.setViewTreeLifecycleOwner(owner)
        rootView.setViewTreeSavedStateRegistryOwner(owner)
        super.onAttachedToWindow()
    }

    /** Its size goes along when it starts, so not before it has one. */
    private var first: Intent? = null
    private var isStarted = false

    /** Starts it, and with [place] on the way there. */
    fun open(place: String?) {
        val intent = place?.let { directions(it) }
        if (isStarted) {
            intent?.let(app::newIntent)
        } else {
            first = intent
            if (width > 0) start()
        }
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (!isStarted && w > 0) post(::start)
    }

    private fun start() {
        if (isStarted) return
        isStarted = true
        app.connect(first)
        app.setVisible(true)
    }

    private fun directions(place: String): Intent {
        val asked = toCarAppNavigation("androidx.car.app.action.NAVIGATE", "geo:0,0?q=" + Uri.encode(place), locationAlias = false,
            wazeFormat = AppQuirks.takesWazeNavigationFormat(info.packageName, info.versionCode))
        return Intent(asked.action, Uri.parse(asked.data)).setComponent(info.service)
    }

    fun night(isNight: Boolean) {
        if (night == isNight) return
        night = isNight
        app.configurationChanged()
    }

    fun back() = app.back()

    /** For good, and the way it shows is over too with [andRoute]. */
    fun close(andRoute: Boolean) {
        if (andRoute && app.navigating) app.stopNavigation()
        app.release()
        scope.cancel()
        owner.lifecycle.currentState = Lifecycle.State.DESTROYED
    }
}
