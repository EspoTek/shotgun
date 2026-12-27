package net.prototux.aare.privileged

import android.content.pm.PackageManager
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.distinctUntilChanged
import rikka.shizuku.Shizuku

/** Whether this app may have things done with adb's rights: Shizuku runs, and allows it. */
object Privileged {
    /** Any thread. */
    fun now(): Boolean = Shizuku.pingBinder() && Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED

    /** The same, now and each time it changes. */
    val changes: Flow<Boolean> = callbackFlow {
        val came = Shizuku.OnBinderReceivedListener { trySend(now()) }
        val went = Shizuku.OnBinderDeadListener { trySend(false) }
        val answered = Shizuku.OnRequestPermissionResultListener { _, _ -> trySend(now()) }
        Shizuku.addBinderReceivedListener(came)
        Shizuku.addBinderDeadListener(went)
        Shizuku.addRequestPermissionResultListener(answered)
        send(now())
        awaitClose {
            Shizuku.removeBinderReceivedListener(came)
            Shizuku.removeBinderDeadListener(went)
            Shizuku.removeRequestPermissionResultListener(answered)
        }
    }.conflate().distinctUntilChanged()
}
