package com.espotek.shotgun.voice

import android.content.Context
import android.util.AtomicFile
import com.espotek.shotgun.live.Did
import com.espotek.shotgun.live.Live
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.io.IOException

/**
 * What was asked for lately, for [com.espotek.shotgun.live.State.recent]. A message's words are in it, so it stays
 * in the app's own files, which no backup copies. Main thread only.
 */
internal class Recent(context: Context, private val scope: CoroutineScope, private val live: Live) {
    private val file = AtomicFile(File(context.filesDir, "recent.json"))
    private val json = Json { ignoreUnknownKeys = true }

    /** One at a time, in the order they were made. */
    private val writing = Dispatchers.IO.limitedParallelism(1)

    init {
        if (file.baseFile.exists()) {
            val kept = json.decodeFromString<List<Did>>(file.readFully().decodeToString())
            live.change { it.copy(recent = kept) }
        }
    }

    fun add(did: Did) {
        live.change { it.copy(recent = (listOf(did) + it.recent).take(MOST)) }
        val text = json.encodeToString(live.state.value.recent)
        scope.launch(writing) {
            val out = file.startWrite()
            try {
                out.write(text.toByteArray())
            } catch (e: IOException) {
                file.failWrite(out)
                throw e
            }
            file.finishWrite(out)
        }
    }

    private companion object {
        const val MOST = 20
    }
}
