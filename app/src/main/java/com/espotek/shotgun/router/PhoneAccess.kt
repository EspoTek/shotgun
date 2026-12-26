package com.espotek.shotgun.router

import android.app.Notification
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * What the owner's "notification access" gives. Media apps take requests from the car and from apps that have
 * it, which is Android's mark of a trusted controller, and having such a service is the only way to be given it.
 *
 * It is also how a ringing alarm is seen and stopped, and how the next turn of the directions is known.
 */
class PhoneAccess : NotificationListenerService() {

    /** A notification that was posted, or changed, or is gone. */
    sealed interface Change {
        val notification: StatusBarNotification

        data class Posted(override val notification: StatusBarNotification) : Change
        data class Removed(override val notification: StatusBarNotification) : Change
    }

    override fun onListenerConnected() {
        service.value = this
    }

    override fun onListenerDisconnected() {
        service.value = null
    }

    override fun onNotificationPosted(notification: StatusBarNotification) {
        news.tryEmit(Change.Posted(notification))
    }

    override fun onNotificationRemoved(notification: StatusBarNotification) {
        news.tryEmit(Change.Removed(notification))
    }

    /** The alarms ringing now. */
    fun ringing(): List<StatusBarNotification> = activeNotifications.filter { isRinging(it.notification) }

    companion object {
        private val service = MutableStateFlow<PhoneAccess?>(null)
        private val news = MutableSharedFlow<Change>(extraBufferCapacity = 64, onBufferOverflow = BufferOverflow.DROP_OLDEST)

        /** The service, while Android has it running: from soon after this app starts, if it has access. */
        val connected = service.asStateFlow()

        /**
         * What happens to the notifications from now on, sent from the main thread. For those there are already, see
         * [getActiveNotifications] once [connected]. Who is slow to collect misses the oldest.
         */
        val changes = news.asSharedFlow()

        /** An alarm that is coming up or was missed has a notification too, but not one that takes over the screen. */
        fun isRinging(notification: Notification) = notification.category == Notification.CATEGORY_ALARM && notification.fullScreenIntent != null

        fun component(context: Context) = ComponentName(context, PhoneAccess::class.java)

        fun isGranted(context: Context) =
            context.getSystemService(NotificationManager::class.java).isNotificationListenerAccessGranted(component(context))
    }
}
