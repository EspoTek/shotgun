package com.espotek.shotgun.router

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo

val MapApp.packageName
    get() = when (this) {
        MapApp.GOOGLE_MAPS -> "com.google.android.apps.maps"
        MapApp.WAZE -> "com.waze"
    }

/** What opens the app with the way to [place]. */
fun MapApp.link(place: String) = when (this) {
    // Not "google.navigation:", which Google Maps drops while the phone is locked, even on a display that isn't.
    MapApp.GOOGLE_MAPS -> "https://www.google.com/maps/dir/?api=1&destination=${Uri.encode(place)}&travelmode=driving&dir_action=navigate"
    MapApp.WAZE -> "https://waze.com/ul?q=${Uri.encode(place)}&navigate=yes"
}

/**
 * Starts turn-by-turn directions: on the car's screen in the car, where the phone can stay locked ([com.espotek.shotgun.car.CarScreen]),
 * and otherwise on the phone, which the owner is holding.
 */
suspend fun navigate(app: App, to: Command.Navigate) {
    if (app.packageManager.getLaunchIntentForPackage(to.app.packageName) == null) throw CantDo("${to.app.title} isn't installed.")
    if (app.carFront.isThere) return app.carFront.directions(to.app, to.place)
    // Android silently drops an app that is opened from the background, unless the owner has allowed it.
    if (!Settings.canDrawOverlays(app)) throw CantDo("On your phone, open Shotgun's settings and let it open ${to.app.title}.")
    try {
        app.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(to.app.link(to.place))).setPackage(to.app.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: ActivityNotFoundException) {
        throw CantDo("${to.app.title} can't show the way there.", e)
    }
}
