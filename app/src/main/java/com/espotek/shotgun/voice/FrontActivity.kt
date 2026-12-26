package com.espotek.shotgun.voice

import android.app.Activity
import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.os.Process
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Nothing to see. While it is in front, over the lock screen too, Android lets this app have speech
 * recognised.
 *
 * It allows that only to an app that is on the screen, or that one on the screen put to work. AARE
 * shares what it is allowed with the app it shows in the car, but when the car's Bluetooth started it
 * and nobody opened it on the phone, it isn't allowed that itself. Main thread only.
 */
class FrontActivity : Activity() {

    override fun onResume() {
        super.onResume()
        current = this
        if (!wanted) finish()
    }

    override fun onDestroy() {
        if (current === this) current = null
        super.onDestroy()
    }

    companion object {
        /** A locked phone has to turn its screen on first. */
        private const val SHOWN_MS = 4_000L
        private const val LOOK_AGAIN_MS = 50L

        private var current: FrontActivity? = null
        private var wanted = false

        /** Whether speech can be recognised, after coming to the front if that is what it takes. Stays there until [leave]. */
        suspend fun comeIfNeeded(context: Context): Boolean {
            wanted = true
            if (mayListen(context)) return true
            context.startActivity(Intent(context, FrontActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return withTimeoutOrNull(SHOWN_MS) {
                while (!mayListen(context)) delay(LOOK_AGAIN_MS)
                true
            } ?: false
        }

        fun leave() {
            wanted = false
            current?.finish()
        }

        /**
         * The permission alone doesn't say: it is only good while in use. One of these on its way out still counts
         * as in front for a moment, which is over before the recogniser has started.
         *
         * Android 16 names this check anew, with a name that is out of date on 14 and 15.
         */
        @Suppress("DEPRECATION")
        private fun mayListen(context: Context) = current?.isFinishing != true && context.getSystemService(AppOpsManager::class.java)
            .unsafeCheckOpNoThrow(AppOpsManager.OPSTR_RECORD_AUDIO, Process.myUid(), context.packageName) == AppOpsManager.MODE_ALLOWED
    }
}
