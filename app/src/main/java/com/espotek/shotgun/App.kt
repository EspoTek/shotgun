package com.espotek.shotgun

import android.app.Application
import com.espotek.shotgun.live.Live
import com.espotek.shotgun.live.Sources
import com.espotek.shotgun.phone.Settings
import com.espotek.shotgun.stage.Actions
import com.espotek.shotgun.themes.Themes
import com.espotek.shotgun.voice.Conversation
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/** The one of each thing the app has. */
class App : Application() {
    /** Main thread, for as long as the app runs. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    val live = Live()
    val settings by lazy { Settings(this) }
    val themes by lazy { Themes(this) }
    val conversation by lazy { Conversation(this) }
    val actions by lazy { Actions(this) }
    val sources by lazy { Sources(this) }

    override fun onCreate() {
        super.onCreate()
        // Shizuku's helper runs in a process of its own, with none of this in it.
        if (getProcessName() != packageName) return
        themes.start()
        settings.start()
        sources.start()
        // It has what was done before to show, from the start.
        conversation
    }
}

val android.content.Context.app get() = applicationContext as App
