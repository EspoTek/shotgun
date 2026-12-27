package com.espotek.shotgun.router

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioManager
import android.net.Uri
import android.os.Bundle
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.telecom.TelecomManager
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.phone.Permits
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Everyone in the phone's contacts who has a number. Somebody who is in there twice, for two accounts, is one. */
suspend fun contacts(context: Context): List<Contact> = withContext(Dispatchers.IO) {
    val found = LinkedHashMap<String, MutableList<Contact.Number>>()
    val columns = arrayOf(Phone.DISPLAY_NAME_PRIMARY, Phone.NUMBER, Phone.TYPE, Phone.IS_SUPER_PRIMARY)
    checkNotNull(context.contentResolver.query(Phone.CONTENT_URI, columns, null, null, null)) { "Android gave no contacts at all" }.use { row ->
        while (row.moveToNext()) {
            // A contact of nothing but a number has no name to call it by.
            val name = row.getString(0) ?: continue
            val line = when (row.getInt(2)) {
                Phone.TYPE_MOBILE, Phone.TYPE_WORK_MOBILE -> Line.MOBILE
                Phone.TYPE_HOME -> Line.HOME
                Phone.TYPE_WORK, Phone.TYPE_COMPANY_MAIN -> Line.WORK
                else -> null
            }
            found.getOrPut(name) { ArrayList() } += Contact.Number(row.getString(1), line, isFirst = row.getInt(3) != 0)
        }
    }
    found.map { (name, numbers) -> Contact(name, numbers) }
}

/** Starts the call, by the phone's own app for that. Its sound goes where the phone's calls go: to the car, once it is connected for that, or else to the phone, [aloud]. */
@SuppressLint("MissingPermission") // See Permits.calls, which whoever calls this has looked at.
fun startCall(context: Context, number: String, aloud: Boolean) =
    context.getSystemService(TelecomManager::class.java)
        .placeCall(Uri.fromParts("tel", number, null), Bundle().apply { putBoolean(TelecomManager.EXTRA_START_CALL_WITH_SPEAKERPHONE, aloud) })

/** Somebody is on the phone, or it is ringing at the other end. Not while it rings here: nothing has been answered yet. */
fun isInCall(context: Context) = context.getSystemService(AudioManager::class.java).mode == AudioManager.MODE_IN_CALL

/** Does nothing when it doesn't ring. */
@SuppressLint("MissingPermission")
@Suppress("DEPRECATION") // What came in its place is only for the phone's own app for calls.
fun takeCall(context: Context) {
    if (Permits(context).calls && context.getSystemService(AudioManager::class.java).mode == AudioManager.MODE_RINGTONE) context.getSystemService(TelecomManager::class.java).acceptRingingCall()
}

@SuppressLint("MissingPermission")
@Suppress("DEPRECATION") // As above.
fun endCall(context: Context) {
    if (!Permits(context).calls) throw CantDo("On your phone, open Shotgun's settings and let it make calls.")
    context.getSystemService(TelecomManager::class.java).endCall()
}
