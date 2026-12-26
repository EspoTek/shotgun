package com.espotek.shotgun.router

import android.content.Context
import android.net.Uri
import com.espotek.shotgun.CantDo
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

/** Plays a passage in the Bible app, in whichever version and voice were last used there. */
object BiblePlayer {

    /** Waiting to pause at the end of the verses last asked for. */
    private var pausing: Job? = null

    private val http = OkHttpClient.Builder().callTimeout(8, TimeUnit.SECONDS).build()

    /**
     * Returns what is playing once it is. The app plays whole chapters: for a verse, this starts it
     * at that verse, and [scope] outlives the conversation to pause it at the end of the last one. Main thread only.
     */
    suspend fun play(context: Context, scope: CoroutineScope, passage: BibleReference): String {
        pausing?.cancel()
        val chapter = passage.copy(verses = null).toString()
        val remote = MediaRemote.connect(context, MediaApp.BIBLE)
        try {
            val isChapter = { id: String? -> id?.let(Uri::parse)?.getQueryParameter("usfm") == passage.chapterCode }
            val verses = passage.verses
            if (verses == null) return remote.play(chapter, isChapter).also { remote.close() }
            val times = verseTimes(remote.find(chapter, isChapter))
            if (times.isEmpty()) throw CantDo("This version of $chapter can only be played from the start. Ask for $chapter instead.")
            val first = times[verses.first] ?: throw CantDo("$chapter has no verse ${verses.first}.")
            val last = times[verses.last] ?: throw CantDo("$chapter has no verse ${verses.last}.")
            remote.playFrom(first.first, passage.toString())
            pausing = scope.launch {
                try {
                    remote.pauseAt(last.last)
                } finally {
                    remote.close()
                }
            }
            return passage.toString()
        } catch (e: Exception) {
            remote.close()
            throw e
        }
    }

    /**
     * When each verse of the chapter [mediaId] starts and ends in its recording, in milliseconds.
     * Empty for a recording YouVersion has no times for.
     *
     * [mediaId] is the Bible app's: media-id://audiobiblereference/JHN.3/3?usfm=JHN.3&bible_version_id=111&audio_bible_id=3
     */
    private suspend fun verseTimes(mediaId: String): Map<Int, LongRange> {
        val id = Uri.parse(mediaId)
        fun part(name: String) = id.getQueryParameter(name) ?: throw CantDo("The Bible app has changed, and I can't find verses in it any more.")
        val url = Uri.parse("https://audio-bible.youversionapi.com/3.1/chapter.json").buildUpon()
            .appendQueryParameter("id", part("audio_bible_id"))
            .appendQueryParameter("version_id", part("bible_version_id"))
            .appendQueryParameter("reference", part("usfm"))
            .build().toString()
        val body = try {
            http.fetch(Request.Builder().url(url).build()).also { if (it.code != 200) throw IOException("HTTP ${it.code}") }.body
        } catch (e: IOException) {
            throw CantDo("I couldn't look up where that verse starts.", e)
        }
        val recording = JSONObject(body).getJSONObject("response").getJSONArray("data").getJSONObject(0)
        val timing = recording.optJSONArray("timing") ?: return emptyMap()
        return (0 until timing.length()).map(timing::getJSONObject).associate {
            it.getString("usfm").substringAfterLast('.').toInt() to it.getDouble("start").toMs()..it.getDouble("end").toMs()
        }
    }

    private fun Double.toMs() = (this * 1000).toLong()
}
