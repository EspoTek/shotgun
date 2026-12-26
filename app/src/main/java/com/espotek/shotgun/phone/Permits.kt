package com.espotek.shotgun.phone

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Settings
import com.espotek.shotgun.router.PhoneAccess
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import rikka.shizuku.Shizuku
import rikka.shizuku.ShizukuProvider

/** AARE, which puts this app on the car's screen. */
const val AARE = "net.prototux.aare"

/** What the owner lets this app do, as it is right now: Android doesn't say when it changes. Any thread. */
class Permits(private val context: Context) {
    @Serializable
    enum class ShizukuIs {
        @SerialName("missing") MISSING,
        @SerialName("off") OFF,
        /** On, but this app isn't allowed to use it. */
        @SerialName("refusing") REFUSING,
        @SerialName("ready") READY,
    }

    /** The notification listener, by the name Android gives the access to. */
    val listener = PhoneAccess.component(context)

    val microphone get() = has(Manifest.permission.RECORD_AUDIO)
    val notifications get() = has(Manifest.permission.POST_NOTIFICATIONS)
    val notificationAccess get() = context.getSystemService(NotificationManager::class.java).isNotificationListenerAccessGranted(listener)
    val overApps get() = Settings.canDrawOverlays(context)
    val shizuku
        get() = when {
            Shizuku.pingBinder() -> if (Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED) ShizukuIs.READY else ShizukuIs.REFUSING
            isInstalled(ShizukuProvider.MANAGER_APPLICATION_ID) -> ShizukuIs.OFF
            else -> ShizukuIs.MISSING
        }

    /** Shizuku is off, and it matters: Android remembers that the owner let this app use it. */
    val missesShizuku get() = has(ShizukuProvider.PERMISSION) && !Shizuku.pingBinder()

    fun isInstalled(packageName: String) = context.packageManager.getLaunchIntentForPackage(packageName) != null

    private fun has(permission: String) = context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
}
