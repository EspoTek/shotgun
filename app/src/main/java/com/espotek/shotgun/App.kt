package com.espotek.shotgun

import android.app.Application
import com.espotek.shotgun.car.CarScreen
import com.espotek.shotgun.live.Live
import com.espotek.shotgun.live.Messages
import com.espotek.shotgun.live.Sources
import com.espotek.shotgun.phone.Settings
import com.espotek.shotgun.stage.Actions
import com.espotek.shotgun.themes.Themes
import com.espotek.shotgun.voice.Conversation
import com.espotek.shotgun.voice.Cues
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import net.prototux.aare.DiagLog
import net.prototux.aare.car.HasCarFront
import net.prototux.aare.cert.CarCertificate
import net.prototux.aare.transport.wireless.CarLookout

/** The one of each thing the app has. */
class App : Application(), HasCarFront {
    /** Main thread, for as long as the app runs. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    val live = Live()
    val settings by lazy { Settings(this) }
    val themes by lazy { Themes(this) }
    internal val cues by lazy { Cues(this) }
    val conversation by lazy { Conversation(this) }
    val actions by lazy { Actions(this) }
    val sources by lazy { Sources(this) }
    val messages by lazy { Messages(this) }
    override val carFront by lazy { CarScreen(this) }
    val carLookout by lazy { CarLookout(this) }

    override fun onCreate() {
        super.onCreate()
        // Shizuku's helper runs in a process of its own, with none of this in it.
        if (getProcessName() != packageName) return
        DiagLog.init(this)
        themes.start()
        settings.start()
        sources.start()
        messages.start()
        carLookout.start()
        // It has what was done before to show, from the start.
        conversation
        scope.launch(Dispatchers.IO) {
            while (true) {
                CarCertificate.refresh(this@App)
                delay(CERTIFICATE_MS)
            }
        }
    }

    private companion object {
        /** How often it is looked at whether the car's certificate has to be fetched again. */
        const val CERTIFICATE_MS = 6 * 60 * 60_000L
    }
}

val android.content.Context.app get() = applicationContext as App
