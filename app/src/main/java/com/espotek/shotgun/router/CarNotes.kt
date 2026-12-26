package com.espotek.shotgun.router

import android.content.ContentValues
import android.content.Context
import android.os.Environment
import android.provider.MediaStore
import com.espotek.shotgun.CantDo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter

/** Notes taken in the car: one text file each, in the phone's Documents folder, where any app can open them. */
object CarNotes {

    const val FOLDER = "Car notes"

    suspend fun save(context: Context, text: String) = withContext(Dispatchers.IO) {
        val file = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH.mm.ss")) + ".txt")
            put(MediaStore.MediaColumns.MIME_TYPE, "text/plain")
            put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_DOCUMENTS}/$FOLDER")
        }
        val resolver = context.contentResolver
        val uri = resolver.insert(MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), file) ?: throw CantDo("The phone wouldn't save the note.")
        (resolver.openOutputStream(uri) ?: throw CantDo("The phone wouldn't save the note.")).use { it.write("$text\n".toByteArray()) }
    }
}
