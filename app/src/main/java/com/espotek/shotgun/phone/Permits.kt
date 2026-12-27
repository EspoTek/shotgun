package com.espotek.shotgun.phone

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.provider.Settings
import com.espotek.shotgun.router.PhoneAccess
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import net.prototux.aare.transport.wireless.CarCompanion
import rikka.shizuku.Shizuku
import rikka.shizuku.ShizukuProvider

/** Whatever else on the phone would take the car before this app does: AARE, which this one's car side is made from, and Google's Android Auto. */
val RIVALS = listOf("net.prototux.aare", "com.google.android.projection.gearhead")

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

    /** To find somebody's number, call it, and hang up. */
    val calls get() = CALLS.all(::has)

    /** To find the car over Bluetooth, and join its Wi-Fi. */
    val nearby get() = NEARBY.all(::has)

    /** Android knows the car as this app's: it says when the car is there, and lets this app connect without asking. */
    val isCarKnown get() = CarCompanion.cars(context).isNotEmpty()

    /** A VPN, as Tailscale is, holds this app: then Android keeps it off the car's Wi-Fi. */
    val isInVpn get() = context.getSystemService(ConnectivityManager::class.java).run { getNetworkCapabilities(activeNetwork)?.hasTransport(NetworkCapabilities.TRANSPORT_VPN) == true }

    /** The first of [RIVALS] that is there and switched on. */
    val rival get() = RIVALS.firstOrNull { name ->
        try {
            context.packageManager.getApplicationInfo(name, 0).enabled
        } catch (_: PackageManager.NameNotFoundException) {
            false
        }
    }

    /** Shizuku is off, and it matters: Android remembers that the owner let this app use it. */
    val missesShizuku get() = has(ShizukuProvider.PERMISSION) && !Shizuku.pingBinder()

    fun isInstalled(packageName: String) = context.packageManager.getLaunchIntentForPackage(packageName) != null

    companion object {
        val CALLS = arrayOf(Manifest.permission.READ_CONTACTS, Manifest.permission.CALL_PHONE, Manifest.permission.ANSWER_PHONE_CALLS)
        val NEARBY = arrayOf(Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.NEARBY_WIFI_DEVICES)
    }

    private fun has(permission: String) = context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
}
