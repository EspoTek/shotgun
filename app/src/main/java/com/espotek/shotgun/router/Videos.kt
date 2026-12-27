package com.espotek.shotgun.router

import android.net.Uri
import com.espotek.shotgun.CantDo
import okhttp3.OkHttpClient
import okhttp3.Request
import org.w3c.dom.Element
import java.io.IOException
import java.util.concurrent.TimeUnit
import javax.xml.parsers.DocumentBuilderFactory

/*
 * Lists of videos. NewPipe searches for a car, and says of each thing it finds what it is and where, in its id: "//<app>/item/stream/0?url=…", or "channel" in
 * the place of "stream". A channel's newest it only plays from the top, without a list, so that comes from the feed YouTube has for each channel.
 */

private fun MediaRemote.Item.isA(kind: String) = Uri.parse(id).pathSegments.let { it.size == 3 && it[0] == "item" && it[1] == kind }

/** Videos that have to do with [what], best first. */
internal suspend fun MediaRemote.videosAbout(what: String): List<MediaRemote.Item> =
    search(what).filter { it.isA("stream") }.ifEmpty { throw CantDo("I can't find any videos about $what.") }

/** The channel that is most likely called [name], and its newest videos, newest first. */
internal suspend fun MediaRemote.newestOf(name: String): Pair<String, List<MediaRemote.Item>> {
    val channel = search(name).firstOrNull { it.isA("channel") } ?: throw CantDo("I can't find a channel called $name.")
    val address = checkNotNull(Uri.parse(channel.id).getQueryParameter("url")) { "A channel without an address: ${channel.id}" }
    val id = Regex("/channel/([\\w-]+)").find(address)?.groupValues?.get(1) ?: throw CantDo("${channel.title} isn't on YouTube.")
    val feed = try {
        OkHttpClient.Builder().callTimeout(15, TimeUnit.SECONDS).build().fetch(Request.Builder().url("https://www.youtube.com/feeds/videos.xml?channel_id=$id").build())
    } catch (e: IOException) {
        throw CantDo("I can't reach YouTube.", e)
    }
    if (feed.code != 200) throw CantDo("YouTube won't tell me what's new from ${channel.title}.")
    val videos = inFeed(feed.body).map { (video, title) ->
        val at = Uri.parse(channel.id).buildUpon().clearQuery().path("item/stream/${Uri.parse(channel.id).lastPathSegment}")
        MediaRemote.Item(at.appendQueryParameter("url", "https://www.youtube.com/watch?v=$video").build().toString(), title)
    }
    return channel.title to videos.ifEmpty { throw CantDo("There is nothing on ${channel.title}.") }
}

/** The videos in a channel's feed: YouTube's id of each, and its title. */
internal fun inFeed(xml: String): List<Pair<String, String>> {
    val entries = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(xml.byteInputStream()).getElementsByTagName("entry")
    return (0 until entries.length).map { entries.item(it) as Element }.map { entry ->
        fun said(tag: String) = entry.getElementsByTagName(tag).item(0).textContent.trim()
        said("yt:videoId") to said("title")
    }
}
