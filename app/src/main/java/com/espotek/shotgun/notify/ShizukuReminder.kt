package com.espotek.shotgun.notify

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import com.espotek.shotgun.R
import com.espotek.shotgun.phone.Permits
import rikka.shizuku.Shizuku
import rikka.shizuku.ShizukuProvider

private const val CHANNEL = "reminders"
private const val ID = 7001

/**
 * Says when Shizuku isn't running, and stops saying it once it is.
 *
 * A restart of the phone ends Shizuku. Without root it can only start itself by turning wireless
 * debugging on, and leaving it on, so the owner starts it from a computer. Forgotten, it is first
 * noticed in the car: no sound, and Gemini doesn't hear.
 */
class ShizukuReminder(private val context: Context) {
    private val manager = context.getSystemService(NotificationManager::class.java)
    private val permits = Permits(context)

    /** For as long as this app runs. Shizuku itself wakes the app when it starts. */
    fun watch() {
        Shizuku.addBinderReceivedListenerSticky { manager.cancel(ID) }
        Shizuku.addBinderDeadListener { remind() }
    }

    /** Only an owner who let this app use Shizuku misses it. */
    fun remind() {
        if (!permits.missesShizuku || !permits.notifications) return
        // It may have been removed since.
        val shizuku = context.packageManager.getLaunchIntentForPackage(ShizukuProvider.MANAGER_APPLICATION_ID) ?: return
        manager.createNotificationChannel(NotificationChannel(CHANNEL, context.getString(R.string.channel_reminders), NotificationManager.IMPORTANCE_DEFAULT))
        val text = context.getString(R.string.shizuku_stopped_text)
        manager.notify(
            ID,
            NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.ic_shifty)
                .setContentTitle(context.getString(R.string.shizuku_stopped))
                .setContentText(text)
                .setStyle(NotificationCompat.BigTextStyle().bigText(text))
                .setContentIntent(PendingIntent.getActivity(context, 0, shizuku, PendingIntent.FLAG_IMMUTABLE))
                .setOngoing(true)
                .build(),
        )
    }

    /** The phone has restarted, so Shizuku has stopped. */
    class AfterRestart : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == Intent.ACTION_BOOT_COMPLETED) ShizukuReminder(context).remind()
        }
    }
}
