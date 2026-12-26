package com.espotek.shotgun.router

import android.app.KeyguardManager
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.provider.Settings
import androidx.core.content.ContextCompat
import com.espotek.shotgun.CantDo
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull

/** How long the driver has to unlock the phone. */
private const val UNLOCK_MS = 60_000L

/**
 * Starts turn-by-turn directions on the phone. AARE shows the next turn on the car's screen from there.
 *
 * Android silently drops an app opened from the background, and behind the car's screen this app is in
 * the background, unless the owner let it display over other apps. And it opens nothing over the lock
 * screen: Maps would start behind it and lose the destination, so [askToUnlock] is called first then.
 */
suspend fun navigate(context: Context, to: Command.Navigate, askToUnlock: suspend () -> Unit) {
    if (!Settings.canDrawOverlays(context)) throw CantDo("On your phone, open Shotgun's settings and let it open ${to.app.title}.")
    if (isLocked(context)) {
        askToUnlock()
        withTimeoutOrNull(UNLOCK_MS) { unlocked(context) } ?: throw CantDo("Your phone is still locked, so I haven't started directions.")
    }
    val place = Uri.encode(to.place)
    val (link, app) = when (to.app) {
        MapApp.GOOGLE_MAPS -> "google.navigation:q=$place" to "com.google.android.apps.maps"
        MapApp.WAZE -> "https://waze.com/ul?q=$place&navigate=yes" to "com.waze"
    }
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: ActivityNotFoundException) {
        throw CantDo("${to.app.title} isn't installed.", e)
    }
}

private fun isLocked(context: Context) = context.getSystemService(KeyguardManager::class.java).isKeyguardLocked

/** Returns once the phone is unlocked. */
private suspend fun unlocked(context: Context) {
    val unlocked = CompletableDeferred<Unit>()
    val receiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            unlocked.complete(Unit)
        }
    }
    // Exported because the lock screen sends it, not the system itself. No other app can: it's a protected broadcast.
    ContextCompat.registerReceiver(context, receiver, IntentFilter(Intent.ACTION_USER_PRESENT), ContextCompat.RECEIVER_EXPORTED)
    try {
        // The driver may have been quicker than the question.
        if (isLocked(context)) unlocked.await()
    } finally {
        context.unregisterReceiver(receiver)
    }
}
