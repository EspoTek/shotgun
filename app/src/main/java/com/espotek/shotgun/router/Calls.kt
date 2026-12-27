package com.espotek.shotgun.router

import android.annotation.SuppressLint
import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.telecom.TelecomManager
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

/** Starts the call, by the phone's own app for that. Its sound goes where the phone's calls go, which in the car is the car's Bluetooth. */
@SuppressLint("MissingPermission") // See Permits.calls, which whoever calls this has looked at.
fun startCall(context: Context, number: String) =
    context.getSystemService(TelecomManager::class.java).placeCall(Uri.fromParts("tel", number, null), Bundle.EMPTY)
