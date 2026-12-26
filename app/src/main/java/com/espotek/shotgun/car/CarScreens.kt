package com.espotek.shotgun.car

import android.os.Handler
import android.os.Looper
import androidx.car.app.AppManager
import androidx.car.app.Screen
import androidx.car.app.SurfaceCallback
import androidx.car.app.SurfaceContainer
import androidx.car.app.model.Action
import androidx.car.app.model.ActionStrip
import androidx.car.app.model.Header
import androidx.car.app.model.MessageTemplate
import androidx.car.app.model.Template
import androidx.car.app.navigation.model.NavigationTemplate
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.espotek.shotgun.R
import com.espotek.shotgun.app
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

/**
 * The theme's page on the whole of the car's screen: a map template with nothing on it but the map, and [CarDisplay]
 * draws that.
 */
internal class StageScreen(private val session: CarSession) : Screen(session.carContext), SurfaceCallback, DefaultLifecycleObserver {
    private val display = session.car.display
    private val main = Handler(Looper.getMainLooper())

    /** AARE passes drags on only to an app that lets its map be moved about. */
    private var isMovable = true
    private val isStill = Runnable {
        isMovable = false
        invalidate()
    }

    init {
        lifecycle.addObserver(this)
    }

    override fun onCreate(owner: LifecycleOwner) = carContext.getCarService(AppManager::class.java).setSurfaceCallback(this)

    /** AARE starts afresh each time it shows the app, and what changed before that was dropped. */
    override fun onStart(owner: LifecycleOwner) {
        isMovable = true
        invalidate()
    }

    override fun onDestroy(owner: LifecycleOwner) = main.removeCallbacks(isStill)

    override fun onGetTemplate(): Template = NavigationTemplate.Builder()
        .setActionStrip(NO_ACTIONS)
        .apply { if (isMovable) setMapActionStrip(ActionStrip.Builder().addAction(Action.PAN).build()) }
        .setPanModeListener(::moving)
        .build()

    /**
     * With the first drag AARE goes into a mode of its own, with a button on the page to leave it. It leaves by itself
     * once the map can't be moved, and says so; then it can be again.
     */
    private fun moving(isOn: Boolean) {
        main.removeCallbacks(isStill)
        if (isOn) {
            main.postDelayed(isStill, STILL_MS)
        } else if (!isMovable) {
            isMovable = true
            invalidate()
        }
    }

    override fun onSurfaceAvailable(surfaceContainer: SurfaceContainer) = display.take(surfaceContainer)
    override fun onSurfaceDestroyed(surfaceContainer: SurfaceContainer) = display.letGo()

    override fun onClick(x: Float, y: Float) {
        session.touched()
        display.finger?.tap(x, y)
    }

    override fun onScroll(distanceX: Float, distanceY: Float) {
        session.touched()
        display.finger?.drag(distanceX, distanceY, display.middle())
        // Only while it is on its way to leave that mode: it is waited for from the last move.
        if (main.hasCallbacks(isStill)) {
            main.removeCallbacks(isStill)
            main.postDelayed(isStill, STILL_MS)
        }
    }

    override fun onFling(velocityX: Float, velocityY: Float) {
        display.finger?.fling()
    }

    private companion object {
        const val STILL_MS = 300L

        /** The template has to have a strip and the builder refuses one with nothing in it, so this is made as the library does when it reads one. */
        val NO_ACTIONS: ActionStrip = ActionStrip::class.java.getDeclaredConstructor().apply { isAccessible = true }.newInstance()
    }
}

/**
 * The same in words, for the voice button while directions are running. AARE draws a message as a bar along the bottom, so
 * the map stays.
 */
internal class BarScreen(session: CarSession) : Screen(session.carContext) {
    private val app = carContext.app

    /** The last there was to say. Once it is all over the bar is about to go, and keeps that until it has. */
    private var voice = Voice(phase = Phase.LISTENING)

    init {
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                app.live.state.map { it.voice }.distinctUntilChanged().collect {
                    if (it.phase != Phase.IDLE) voice = it
                    invalidate()
                }
            }
        }
    }

    override fun onGetTemplate(): Template = MessageTemplate.Builder(inWords(voice))
        .setHeader(Header.Builder().setTitle(voice.command?.label ?: carContext.getString(R.string.app_name)).setStartHeaderAction(Action.BACK).build())
        // AARE takes the bar away nine seconds after its last change, unless it is busy.
        .setLoading(voice.phase != Phase.DONE && voice.phase != Phase.FAILED)
        .apply {
            // The one on the wheel means "stop" while there is a bar, so "that was all" needs one of its own.
            if (voice.phase == Phase.LISTENING && voice.options.isEmpty()) addAction(button("Done") { app.conversation.finish() })
            voice.options.take(MOST_BUTTONS).forEach { option -> addAction(button(option) { app.conversation.answer(option) }) }
        }
        .build()

    private fun button(title: String, onClick: () -> Unit) = Action.Builder().setTitle(title).setOnClickListener(onClick).build()

    private companion object {
        /** The library allows no more under a message. */
        const val MOST_BUTTONS = 2
    }
}

/** What the bar says. Never nothing: a message can't be empty. */
internal fun inWords(voice: Voice): String = when (voice.phase) {
    Phase.LISTENING -> if (voice.heard.isNotBlank()) "${voice.heard}…" else voice.prompt.orEmpty().ifBlank { "Listening…" }
    else -> voice.text.ifBlank { voice.heard }.ifBlank { "One moment…" }
}
