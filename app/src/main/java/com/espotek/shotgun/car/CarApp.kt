package com.espotek.shotgun.car

import android.content.Intent
import android.content.res.Configuration
import androidx.activity.OnBackPressedCallback
import androidx.car.app.CarAppService
import androidx.car.app.Screen
import androidx.car.app.ScreenManager
import androidx.car.app.Session
import androidx.car.app.SessionInfo
import androidx.car.app.validation.HostValidator
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import com.espotek.shotgun.App
import com.espotek.shotgun.BuildConfig
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.app
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import com.espotek.shotgun.phone.Settings
import com.espotek.shotgun.stage.Host
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChangedBy
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

/** What AARE, the phone side of Android Auto, binds to. */
class ShotgunCarAppService : CarAppService() {
    override fun createHostValidator(): HostValidator =
        if (BuildConfig.DEBUG) HostValidator.ALLOW_ALL_HOSTS_VALIDATOR
        else HostValidator.Builder(this).addAllowedHost("net.prototux.aare", AARE_CERTIFICATE).build()

    override fun onCreateSession(sessionInfo: SessionInfo): Session = CarSession()

    private companion object {
        /** SHA-256 of the key that AARE's releases are signed with, from its README. */
        const val AARE_CERTIFICATE = "63ef0de1db2c09bb7fb25ce7ea4adc3538af423b885278b59df2889c7f18286f"
    }
}

/** What stays between one [CarSession] and the next: the page, and what it can ask of the car. Main thread only. */
internal class Car private constructor(app: App) : Host {
    /** The one AARE has now, or none. */
    var session: CarSession? = null
    override val mic = CarMic { session?.carContext ?: throw CantDo("The car isn't connected.") }
    val display = CarDisplay(app, this)

    override fun leave() {
        session?.leave()
    }

    override fun openSettings(): Unit = throw CantDo("Settings are on the phone, not in the car.")

    companion object {
        private var one: Car? = null
        fun of(app: App) = one ?: Car(app).also { one = it }
    }
}

/**
 * One stay with AARE: from when it opens the app, by the voice button or from its launcher, until it closes it.
 *
 * AARE tells it about the button before it shows anything ([onCreateScreen], [onNewIntent]), and starts it once it does.
 * It listens only then: AARE gives the microphone to nobody else, and a button pressed twice quickly opens the app and
 * never shows it.
 */
class CarSession : Session() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val app get() = carContext.app
    internal val car get() = Car.of(app)

    /** The button was pressed, and the driver doesn't see anything of it yet. */
    private var isAsked = false

    /** Waits to take the app off the car's screen. */
    private var leaving: Job? = null

    init {
        lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onCreate(owner: LifecycleOwner) {
                car.session = this@CarSession
                car.display.night = carContext.isDarkMode
                // AARE's stop button, the button pressed again under its bar, and the car's own Back.
                carContext.onBackPressedDispatcher.addCallback(object : OnBackPressedCallback(true) {
                    override fun handleOnBackPressed() = back()
                })
            }

            override fun onStart(owner: LifecycleOwner) = shown()
            override fun onStop(owner: LifecycleOwner) = leaveOnceIdle()
            override fun onDestroy(owner: LifecycleOwner) = ended()
        })
    }

    override fun onCreateScreen(intent: Intent): Screen {
        isAsked = intent.isVoiceButton
        // Opened, and then never shown: it was called off. AARE would keep it running behind everything else.
        leaving = scope.launch {
            delay(NOT_SHOWN_MS)
            leave()
        }
        return if (isAsked && isBar()) BarScreen(this) else StageScreen(this)
    }

    override fun onNewIntent(intent: Intent) {
        if (!intent.isVoiceButton) return
        // On the screen already, it stays there afterwards if it was going to.
        if (lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) app.actions.listen(car) else isAsked = true
    }

    override fun onCarConfigurationChanged(newConfiguration: Configuration) {
        car.display.night = carContext.isDarkMode
    }

    /** Whether the button is answered in AARE's bar, over what is on the screen, instead of on all of it. */
    private fun isBar() = when (app.settings.carView) {
        Settings.CarView.AUTO -> app.live.state.value.nav != null
        Settings.CarView.FULL -> false
        Settings.CarView.BAR -> true
    }

    private fun shown() {
        leaving?.cancel()
        if (!isAsked) return
        isAsked = false
        app.actions.listen(car)
        // A bar never stays: it is over something the driver was looking at.
        if (!app.settings.staysOpen || isBarShown()) leaveOnceIdle()
    }

    private fun isBarShown() = carContext.getCarService(ScreenManager::class.java).top is BarScreen

    /** The driver touched the page, so it isn't taken away from them. */
    internal fun touched() {
        leaving?.cancel()
    }

    private fun back() {
        isAsked = false
        if (app.live.state.value.voice.phase == Phase.IDLE) leave() else app.conversation.cancel()
    }

    /**
     * Off the screen when nothing is going on any more, and AARE's own is there again. A moment later, that is: from one
     * command to the next it can be idle too. Out of sight, that goes for an app that was opened to stay as well: only a
     * new session can come up as a bar.
     *
     * Except when it has just changed to another theme, in sight: that is something to look at, so it stays.
     */
    private fun leaveOnceIdle() {
        leaving?.cancel()
        leaving = scope.launch {
            app.live.state.map { it.voice }.distinctUntilChangedBy { it.phase }.collectLatest { voice ->
                if (isAnotherTheme(voice) && !isBarShown() && lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) leaving?.cancel()
                if (voice.phase != Phase.IDLE) return@collectLatest
                delay(IDLE_MS)
                leave()
            }
        }
    }

    internal fun leave() = carContext.finishCarApp()

    private fun ended() {
        scope.cancel()
        // Another one has begun already, and has the page and the microphone.
        if (car.session !== this) return
        // Half a sentence isn't acted on, and nobody is there to answer. What was agreed to is still done.
        if (app.actions.startedBy === car && needsDriver(app.live.state.value.voice)) app.conversation.cancel()
        car.display.letGo()
        car.session = null
    }

    private val Intent.isVoiceButton get() = action == Intent.ACTION_VOICE_COMMAND

    private companion object {
        const val NOT_SHOWN_MS = 5_000L
        const val IDLE_MS = 300L
    }
}

/**
 * It can't go on without the driver: they are speaking, or have a question to answer. The microphone doesn't say. AARE closes it
 * first and the app only then, and a microphone that closes means "that was all": the words are still being worked out.
 */
internal fun needsDriver(voice: Voice) = voice.phase == Phase.LISTENING || voice.prompt != null

/** The theme was changed just now. What themes there are is of the same kind, but has no subject. */
internal fun isAnotherTheme(voice: Voice) = voice.phase == Phase.DONE && voice.command?.kind == Kind.THEME && voice.command.subject.isNotEmpty()
