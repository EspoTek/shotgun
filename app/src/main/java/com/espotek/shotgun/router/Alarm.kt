package com.espotek.shotgun.router

import android.app.PendingIntent
import android.content.Context
import android.util.Log
import com.espotek.shotgun.CantDo
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull

private const val CONNECT_MS = 5_000L
private const val STOP_MS = 3_000L

/** "Stop" in Google's Clock, "Dismiss" in older and other ones. Never "Snooze". */
private val stopTitle = Regex("\\b(?:stop|dismiss)\\b", RegexOption.IGNORE_CASE)

/**
 * Stops the alarm that is ringing, with the Stop button of its own notification, so it works with
 * the phone locked too.
 *
 * Android has a request for this, AlarmClock.ACTION_DISMISS_ALARM, but when nothing is ringing it
 * quietly turns off the next alarm instead, which may be tomorrow morning's.
 */
suspend fun stopAlarm(context: Context) {
    if (!PhoneAccess.isGranted(context)) throw CantDo("On your phone, open Shotgun's settings and let it stop alarms.")
    val access = withTimeoutOrNull(CONNECT_MS) { PhoneAccess.connected.filterNotNull().first() } ?: throw CantDo("I can't see your alarms right now.")
    val ringing = access.ringing()
    if (ringing.isEmpty()) throw CantDo("No alarm is ringing.")
    for (alarm in ringing) {
        val stop = alarm.notification.actions.orEmpty().firstOrNull { stopTitle.containsMatchIn(it.title) } ?: throw CantDo("Your clock app has no stop button I can press.")
        try {
            stop.actionIntent.send()
        } catch (e: PendingIntent.CanceledException) {
            // Its button went with it, so it has just stopped by itself. If it hasn't, that shows below.
            Log.i("Alarm", "The alarm's button is gone", e)
        }
    }
    withTimeoutOrNull(STOP_MS) { while (access.ringing().isNotEmpty()) delay(100) } ?: throw CantDo("The alarm wouldn't stop.")
}
