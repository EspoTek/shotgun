package com.espotek.shotgun.phone

import android.Manifest
import android.content.res.Configuration
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.app
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Surface
import com.espotek.shotgun.stage.Host
import com.espotek.shotgun.stage.Stage
import com.espotek.shotgun.voice.Mic
import com.espotek.shotgun.voice.PhoneMic
import kotlinx.coroutines.launch

/** The theme on the phone, with the phone's own microphone. */
class MainActivity : ComponentActivity(), Host {
    private lateinit var stage: Stage

    /** Android answers a second question at once, with a no, while the first is still on the screen. */
    private var isAsking = false
    private val ask = registerForActivityResult(ActivityResultContracts.RequestPermission()) { allowed ->
        isAsking = false
        // They tapped to be heard, so go on with that.
        if (allowed) lifecycleScope.launch { app.actions.perform("listen", null, this@MainActivity) }
        // Refused without a word means Android no longer asks. The settings say why it is needed, and where to change it.
        else if (!shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) SettingsActivity.open(this, "permits")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        stage = Stage(this, Surface.PHONE, this)
        setContentView(stage)
        lifecycleScope.launch { app.themes.current.collect { showNight(resources.configuration) } }
    }

    /** Turned, resized or gone dark: the page sees to all of it by itself, so it isn't started again. See the manifest. */
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        showNight(newConfig)
    }

    override fun onStart() {
        super.onStart()
        stage.shown(true)
        // Perhaps that is what they opened it for.
        app.carLookout.look()
    }

    override fun onStop() {
        stage.shown(false)
        // Nobody is there to be heard, or to answer. Once it has been understood, let it finish: directions open over this, and so does Gemini.
        val voice = app.live.state.value.voice
        if (app.actions.startedBy === this && (voice.phase == Phase.LISTENING || voice.prompt != null)) app.conversation.cancel()
        super.onStop()
    }

    override fun onDestroy() {
        stage.close()
        super.onDestroy()
    }

    private fun showNight(configuration: Configuration) {
        val night = configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        stage.night = night
        // The clock and battery are Android's to draw, over the theme's top edge.
        val dark = !night && isPale(app.themes.current.value.manifest.background)
        WindowCompat.getInsetsController(window, stage).apply { isAppearanceLightStatusBars = dark; isAppearanceLightNavigationBars = dark }
    }

    /** [colour] as CSS has it, #rgb or #rrggbb. */
    private fun isPale(colour: String): Boolean {
        val digits = colour.removePrefix("#").let { if (it.length < 6) it.flatMap { digit -> listOf(digit, digit) }.joinToString("") else it }.take(6)
        return Color.luminance(Color.parseColor("#$digits")) > 0.4f
    }

    // --- what the theme's page can ask of the phone

    /** Asks to be allowed when it isn't yet, and is only asked for when it is needed. */
    override val mic: Mic
        get() {
            // A question can come up after the owner has left, and there is nothing to ask on then either.
            if (Permits(this).microphone || !isOnScreen) return microphone
            if (!isAsking) ask.launch(Manifest.permission.RECORD_AUDIO)
            isAsking = true
            throw CantDo("I need the microphone to hear you.")
        }

    override fun leave() = Unit

    override fun openMap(): Unit = throw CantDo("The map is only in the car.")

    override fun openSettings() = SettingsActivity.open(this)

    private val isOnScreen get() = lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)

    /** The phone's own, while this can be seen. */
    private val microphone = Mic {
        if (!isOnScreen) throw CantDo("Shotgun isn't open on your phone any more.")
        PhoneMic(applicationContext).open()
    }
}
