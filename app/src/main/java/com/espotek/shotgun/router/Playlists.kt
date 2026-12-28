package com.espotek.shotgun.router

import android.net.Uri
import com.espotek.shotgun.CantDo
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runInterruptible
import okhttp3.OkHttpClient
import okhttp3.RequestBody.Companion.toRequestBody
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.downloader.Downloader
import org.schabi.newpipe.extractor.downloader.Request
import org.schabi.newpipe.extractor.downloader.Response
import org.schabi.newpipe.extractor.exceptions.ExtractionException
import org.schabi.newpipe.extractor.exceptions.ReCaptchaException
import org.schabi.newpipe.extractor.playlist.PlaylistInfoItem
import org.schabi.newpipe.extractor.services.youtube.linkHandler.YoutubeSearchQueryHandlerFactory.PLAYLISTS

/*
 * Whole playlists on YouTube. NewPipe's own search, as a car may ask it, finds one of them among many videos, or none at all: "christmas carols playlist" had 19 videos
 * and one list (2026-12-28). So this asks for lists alone, by way of the library NewPipe itself is made with, and NewPipe plays the one that is picked.
 */

private object Web : Downloader() {
    private val client = OkHttpClient.Builder().callTimeout(20, TimeUnit.SECONDS).build()

    override fun execute(request: Request): Response {
        val ask = okhttp3.Request.Builder().url(request.url()).method(request.httpMethod(), request.dataToSend()?.toRequestBody())
            .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0")
        request.headers().forEach { (name, values) ->
            ask.removeHeader(name)
            values.forEach { ask.addHeader(name, it) }
        }
        client.newCall(ask.build()).execute().use {
            if (it.code == 429) throw ReCaptchaException("YouTube wants to see a person", request.url())
            return Response(it.code, it.message, it.headers.toMultimap(), it.body!!.string(), it.request.url.toString())
        }
    }
}

/** The address and the title of each playlist that has to do with [what], best first. */
internal fun playlistsOnYouTube(what: String): List<Pair<String, String>> {
    NewPipe.init(Web)
    val search = ServiceList.YouTube.getSearchExtractor(what, listOf(PLAYLISTS), "")
    search.fetchPage()
    return search.initialPage.items.filterIsInstance<PlaylistInfoItem>().map { it.url to it.name.trim() }
}

/** The same, as something NewPipe can play from its first video to its last. */
internal suspend fun playlistsAbout(what: String): List<MediaRemote.Item> {
    val found = try {
        runInterruptible(Dispatchers.IO) { playlistsOnYouTube(what) }
    } catch (e: IOException) {
        throw CantDo("I can't reach YouTube.", e)
    } catch (e: ExtractionException) {
        throw CantDo("YouTube won't tell me which playlists it has.", e)
    }
    // NewPipe's own id for a thing it found, as its search gives it: 0 is YouTube.
    return found.map { (address, title) ->
        MediaRemote.Item(Uri.Builder().authority(MediaApp.NEWPIPE.packageName).path("item/playlist/0").appendQueryParameter("url", address).build().toString(), title)
    }.ifEmpty { throw CantDo("I can't find any playlists for $what.") }
}
