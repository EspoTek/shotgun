package com.espotek.shotgun.car

import android.content.Context
import android.view.View
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.router.MapApp
import com.espotek.shotgun.router.link
import com.espotek.shotgun.router.packageName
import net.prototux.aare.host.HostedApp
import net.prototux.aare.launch.AppView
import net.prototux.aare.privileged.Privileged

/** A map app on the car's screen. Main thread only. */
internal interface CarMap {
    val view: View

    /** Shows the way to [place], or without one whatever it was showing. */
    fun open(place: String?)
    fun back()
    fun night(isNight: Boolean)

    /** For good, and with [andApp] what it was showing is over too. */
    fun close(andApp: Boolean)

    companion object {
        /** [onThere] is called once it can be seen, and [onGone] with the reason if it can't, then or later. */
        fun of(which: MapApp, window: Context, place: String?, onThere: () -> Unit, onGone: (String) -> Unit): CarMap = when (which) {
            MapApp.WAZE -> InCarVersion(window, which, place, onThere, onGone)
            MapApp.GOOGLE_MAPS -> AsOnThePhone(window, which, place, onThere, onGone)
        }
    }
}

/** With the app's own car version, which is made for this. */
private class InCarVersion(window: Context, which: MapApp, place: String?, onThere: () -> Unit, onGone: (String) -> Unit) : CarMap {
    override val view = HostedApp(window, which.packageName, window.resources.displayMetrics.densityDpi) {
        when (it) {
            HostedApp.Is.There -> onThere()
            is HostedApp.Is.Gone -> onGone(it.why)
        }
    }

    init {
        view.open(place)
    }

    override fun open(place: String?) = view.open(place)
    override fun back() = view.back()
    override fun night(isNight: Boolean) = view.night(isNight)
    override fun close(andApp: Boolean) = view.close(andRoute = andApp)
}

/** With the app as it is on the phone. Google Maps has a car version too, which only Google's own Android Auto can show. */
private class AsOnThePhone(window: Context, private val which: MapApp, place: String?, onThere: () -> Unit, onGone: (String) -> Unit) : CarMap {
    init {
        if (!Privileged.now()) throw CantDo("Shizuku is off on your phone, so I can't open ${which.title} here.")
    }

    override val view = AppView(window, which.packageName, place?.let(which::link), window.resources.displayMetrics.densityDpi) {
        when (it) {
            AppView.Is.Starting -> Unit
            AppView.Is.There -> onThere()
            is AppView.Is.Gone -> onGone(it.why)
        }
    }

    override fun open(place: String?) {
        place?.let { view.open(which.link(it)) }
    }

    override fun back() = view.back()

    /** It goes by the phone's own. */
    override fun night(isNight: Boolean) = Unit
    override fun close(andApp: Boolean) = view.close(andApp)
}
