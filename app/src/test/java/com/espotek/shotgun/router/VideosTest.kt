package com.espotek.shotgun.router

import org.junit.Assert.assertEquals
import org.junit.Test

class VideosTest {
    /** Cut from the real one of a channel, 2026-12-27. */
    @Test
    fun aFeedGivesEachVideoAndNotTheChannelItself() = assertEquals(
        listOf("vndWIXZtD1A" to "If you have a Claude sub, watch this", "ezKv7ToxU60" to "Opus & friends"),
        inFeed("""<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <title>Theo - t3․gg</title>
 <entry><id>yt:video:vndWIXZtD1A</id><yt:videoId>vndWIXZtD1A</yt:videoId><title>If you have a Claude sub, watch this</title>
  <media:group><media:title>If you have a Claude sub, watch this</media:title></media:group></entry>
 <entry><id>yt:video:ezKv7ToxU60</id><yt:videoId>ezKv7ToxU60</yt:videoId><title>Opus &amp; friends</title></entry>
</feed>"""),
    )
}
