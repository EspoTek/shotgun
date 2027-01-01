package com.espotek.shotgun.router

import com.espotek.shotgun.router.Command.CloseMap
import com.espotek.shotgun.router.Command.Ask
import com.espotek.shotgun.router.Command.Bible
import com.espotek.shotgun.router.Command.Gemini
import com.espotek.shotgun.router.Command.Message
import com.espotek.shotgun.router.Command.Navigate
import com.espotek.shotgun.router.Command.OpenMap
import com.espotek.shotgun.router.Command.Note
import com.espotek.shotgun.router.Command.Play
import com.espotek.shotgun.router.Command.StopAlarm
import com.espotek.shotgun.router.Command.Call
import com.espotek.shotgun.router.Command.Help
import com.espotek.shotgun.router.Command.FindPlaylist
import com.espotek.shotgun.router.Command.Playlist
import com.espotek.shotgun.router.Command.Resume
import com.espotek.shotgun.router.Command.Unknown
import com.espotek.shotgun.router.Command.Videos
import com.espotek.shotgun.router.MapApp.GOOGLE_MAPS
import com.espotek.shotgun.router.MapApp.WAZE
import com.espotek.shotgun.router.Service.SMS
import com.espotek.shotgun.router.Service.TELEGRAM
import com.espotek.shotgun.router.Service.WHATSAPP
import org.junit.Assert.assertEquals
import org.junit.Test

class CommandTest {

    /** With themes installed, whose commands must take nothing from the others. */
    private val themes = listOf(
        ThemeName("tui", "Terminal", listOf("tui", "t3 tui", "t3")), ThemeName("sprinkles", "Sprinkle Party", listOf("party")),
        ThemeName("everyday", "Everyday"), ThemeName("maps", "Road Maps", listOf("alarm", "note", "home")),
    )

    private fun parse(said: String): Command = Command.parse(said, emptyList()).also { assertEquals(said, it, Command.parse(said, themes)) }

    private fun check(vararg cases: Pair<String, Command>) = cases.forEach { (said, wanted) -> assertEquals(said, wanted, parse(said)) }

    @Test
    fun play() = check(
        "play Dire Straits" to Play("Dire Straits"),
        "Play Sultans of Swing by Dire Straits on NewPipe" to Play("Sultans of Swing by Dire Straits"),
        "please play the news on YouTube" to Play("the news"),
        "play" to Play(""),
        "put on some jazz" to Play("some jazz"),
        "play Mark my words" to Play("Mark my words"),
        "play Numbers by Kraftwerk" to Play("Numbers by Kraftwerk"),
        "play Maps by the Yeah Yeah Yeahs" to Play("Maps by the Yeah Yeah Yeahs"),
        "play take me to church" to Play("take me to church"),
        // As the app itself offers it: nothing named yet.
        "play something" to Play(""),
        "Play me something." to Play(""),
        "play something on NewPipe" to Play(""),
        "play something by the Beatles" to Play("something by the Beatles"),
    )

    @Test
    fun resume() = check(
        "resume Dire Straits" to Resume("Dire Straits"),
        "Resume Sultans of Swing by Dire Straits on NewPipe." to Resume("Sultans of Swing by Dire Straits"),
        "please resume playing Hamilton" to Resume("Hamilton"),
        "résumé Hamilton" to Resume("Hamilton"),
        "resume Hamilton from where I left off" to Resume("Hamilton"),
        "keep playing Hamilton" to Resume("Hamilton"),
        "carry on listening to the news" to Resume("the news"),
        // Whatever it was.
        "resume" to Resume(""),
        "Resumé." to Resume(""),
        "resume playing" to Resume(""),
        "resume the music" to Resume(""),
        "resume my playlist" to Resume(""),
        "resume this song" to Resume(""),
        "resume where I left off" to Resume(""),
        "resume on NewPipe" to Resume(""),
        "continue playing" to Resume(""),
        // For Claude to make sense of: NewPipe would play some video about it.
        "resume navigation" to Unknown,
        "resume my road trip playlist" to Unknown,
        "resume John 3:16" to Unknown,
        "continue to the airport" to Unknown,
        "keep left" to Unknown,
        "play Resume by Nobody" to Play("Resume by Nobody"),
    )

    @Test
    fun bible() {
        fun john(chapter: Int, verses: IntRange? = null) = Bible(BibleReference("John", chapter, verses))
        check(
            "play John 3:16" to john(3, 16..16),
            "play John 3 16" to john(3, 16..16),
            // These are answers to "Which verse?" too.
            "read John 3:16" to john(3, 16..16),
            "John 3:16." to john(3, 16..16),
            "play John 316" to john(3, 16..16),
            "play John chapter 3 verse 16" to john(3, 16..16),
            "read me John 3 verses 16 to 18 from the Bible" to john(3, 16..18),
            "play the Bible verse John 3:16" to john(3, 16..16),
            "play a Bible verse from John chapter 3" to john(3),
            "play John 3:16 in the Bible app" to john(3, 16..16),
            "Psalm 23" to Bible(BibleReference("Psalms", 23)),
            "play song 23" to Bible(BibleReference("Psalms", 23)),
            "play song 2" to Play("song 2"),
            "play Psalm 119 verse 105" to Bible(BibleReference("Psalms", 119, 105..105)),
            "play first Corinthians 13:4-7" to Bible(BibleReference("1 Corinthians", 13, 4..7)),
            "play 1st John 4 8" to Bible(BibleReference("1 John", 4, 8..8)),
            "play Song of Songs 2" to Bible(BibleReference("Song of Solomon", 2)),
            "play a Bible verse" to Bible(null),
            "play a Bible verse with the Bible app" to Bible(null),
            "open the Bible" to Bible(null),
        )
        assertEquals("1 Corinthians 13:4-7", BibleReference("1 Corinthians", 13, 4..7).toString())
        assertEquals("1CO.13", BibleReference("1 Corinthians", 13, 4..7).chapterCode)
    }

    @Test
    fun navigate() = check(
        "navigate to Melbourne Zoo" to Navigate("Melbourne Zoo", GOOGLE_MAPS),
        "navigate to Melbourne Zoo with Waze" to Navigate("Melbourne Zoo", WAZE),
        "take me to the airport using ways" to Navigate("the airport", WAZE),
        "Navigate with Google Maps to 12 Smith Street Fitzroy" to Navigate("12 Smith Street Fitzroy", GOOGLE_MAPS),
        "Waze to the airport" to Navigate("the airport", WAZE),
        "open Waze and take me to work" to Navigate("work", WAZE),
        "take me home" to Navigate("home", GOOGLE_MAPS),
        "go home" to Navigate("home", GOOGLE_MAPS),
        "head home" to Navigate("home", GOOGLE_MAPS),
        "let's go back home" to Navigate("home", GOOGLE_MAPS),
        "go home with Waze" to Navigate("home", WAZE),
        "use Waze to go home" to Navigate("home", WAZE),
        "use Waze to get home" to Navigate("home", WAZE),
        "Waze to go home" to Navigate("home", WAZE),
        "open Waze and go home" to Navigate("home", WAZE),
        "get directions to Bunnings" to Navigate("Bunnings", GOOGLE_MAPS),
        "navigate" to Navigate("", GOOGLE_MAPS),
        "drive to Three Ways Roadhouse" to Navigate("Three Ways Roadhouse", GOOGLE_MAPS),
    )

    @Test
    fun thread() = check(
        "open a T3 thread about the login bug" to Command.Thread("the login bug"),
        "open a thread in T3 to fix the login bug" to Command.Thread("fix the login bug"),
        "start a new tea 3 thread, why is prod slow" to Command.Thread("why is prod slow"),
        "ask T3 to check the backups" to Command.Thread("check the backups"),
        "T3 check the backups" to Command.Thread("check the backups"),
        "open a thread" to Command.Thread(""),
        "open T3" to Command.Thread(""),
    )

    @Test
    fun note() = check(
        "take a note buy milk" to Note("buy milk"),
        "Take a note: call the plumber." to Note("call the plumber"),
        "take a note that says play rehearsal is Tuesday" to Note("play rehearsal is Tuesday"),
        "note to self return the drill" to Note("return the drill"),
        "make a note" to Note(""),
    )

    @Test
    fun openMap() = check(
        "open the map" to OpenMap(null),
        "Open the map, please." to OpenMap(null),
        "show the map" to OpenMap(null),
        "show me the map" to OpenMap(null),
        "can you bring up the map" to OpenMap(null),
        "bring the map up" to OpenMap(null),
        "bring the map back" to OpenMap(null),
        "pull up the map" to OpenMap(null),
        "put the map on" to OpenMap(null),
        "turn on the map" to OpenMap(null),
        "turn the map back on" to OpenMap(null),
        "go back to the map" to OpenMap(null),
        "back to the map" to OpenMap(null),
        "go to the map" to OpenMap(null),
        "open the sat nav" to OpenMap(null),
        "Map." to OpenMap(null),
        "the map" to OpenMap(null),
        "open maps" to OpenMap(GOOGLE_MAPS),
        "show Google Maps" to OpenMap(GOOGLE_MAPS),
        "open Waze" to OpenMap(WAZE),
        "switch to ways" to OpenMap(WAZE),
        "Waze" to OpenMap(WAZE),
        // Somewhere to go, or something else altogether.
        "open Waze and take me to work" to Navigate("work", WAZE),
        "go to the map shop" to Navigate("the map shop", GOOGLE_MAPS),
        "navigate with Google Maps" to Navigate("", GOOGLE_MAPS),
        "show me a map of Tasmania" to Unknown,
        "put on Maps by the Yeah Yeah Yeahs" to Play("Maps by the Yeah Yeah Yeahs"),
        "play the map" to Play("the map"),
    )

    @Test
    fun closeMap() = check(
        "close the map" to CloseMap,
        "Close the map, please." to CloseMap,
        "close map" to CloseMap,
        "stop navigation" to CloseMap,
        "stop navigating" to CloseMap,
        "cancel the route" to CloseMap,
        "close Google Maps" to CloseMap,
        "exit Waze" to CloseMap,
        "turn the map off" to CloseMap,
        "turn off the directions" to CloseMap,
        // Not everything with a map in it.
        "navigate to the map shop" to Navigate("the map shop", MapApp.GOOGLE_MAPS),
        "stop the map song" to Unknown,
        "play Close the Map" to Play("Close the Map"),
    )

    @Test
    fun stopAlarm() = check(
        "dismiss the alarm" to StopAlarm,
        "Stop the alarm." to StopAlarm,
        "Stop the alarm, please." to StopAlarm,
        "hey, turn off my alarm please" to StopAlarm,
        "please turn off my alarm" to StopAlarm,
        "turn that alarm off" to StopAlarm,
        "dismiss alarms" to StopAlarm,
        "dismiss all my alarms" to StopAlarm,
        "alarm off" to StopAlarm,
        // One set for later is left alone.
        "cancel my 6 am alarm" to Unknown,
        "stop the alarm for tomorrow" to Unknown,
        "set an alarm for 7" to Unknown,
        "play Alarm by Anne-Marie" to Play("Alarm by Anne-Marie"),
    )

    @Test
    fun gemini() = check(
        "ask Gemini to turn on the lights" to Gemini(alone = false),
        "Hey Gemini, what's the weather tomorrow?" to Gemini(alone = false),
        "Gemini, message Mum I'm late" to Gemini(alone = false),
        "Gemini turn" to Gemini(alone = false),
        "Gemini" to Gemini(alone = true),
        "Hey Gemini." to Gemini(alone = true),
        "Gemini's" to Gemini(alone = true),
        "open Gemini" to Gemini(alone = true),
        "play Gemini by Alesso" to Play("Gemini by Alesso"),
        "take a note ask Gemini about tyres" to Note("ask Gemini about tyres"),
        // It is handed over at the first words, so these must not look like it yet.
        "ask" to Unknown,
        "Gem" to Unknown,
    )

    @Test
    fun videos() = check(
        "play channel t3.gg" to Videos("t3.gg", isChannel = true),
        "Play channel T3 dot GG" to Videos("T3 dot GG", isChannel = true),
        "show me the Veritasium channel" to Videos("Veritasium", isChannel = true),
        "show me the latest videos from Tom Scott" to Videos("Tom Scott", isChannel = true),
        "play the newest from t3.gg" to Videos("t3.gg", isChannel = true),
        "play channel" to Videos("", isChannel = true),
        "Play search horsies" to Videos("horsies", isChannel = false),
        "play search for horsies" to Videos("horsies", isChannel = false),
        "search for horsies" to Videos("horsies", isChannel = false),
        "search YouTube for sourdough" to Videos("sourdough", isChannel = false),
        "show me videos about horsies" to Videos("horsies", isChannel = false),
        "play search" to Videos("", isChannel = false),
        "play Channel Orange" to Videos("Orange", isChannel = true),
        "play Searching for Sugar Man" to Play("Searching for Sugar Man"),
        "play Video Killed the Radio Star" to Play("Video Killed the Radio Star"),
        "play my road trip playlist" to Playlist("road trip", pick = false),
    )

    @Test
    fun askClaude() = check(
        "ask Claude why the sky is blue" to Ask("why the sky is blue", isQuestion = true),
        "Hey, ask Claude: what's a tapir?" to Ask("what's a tapir", isQuestion = true),
        "ask cloud about the moon" to Ask("the moon", isQuestion = true),
        "question for Claude, who sang Fame" to Ask("who sang Fame", isQuestion = true),
        "I have a question" to Ask("", isQuestion = true),
        "ask Claude" to Ask("", isQuestion = true),
        "Claude, play jazz" to Play("jazz"),
        "take a note ask Claude about tyres" to Note("ask Claude about tyres"),
        "questionable" to Unknown,
    )

    @Test
    fun message() = check(
        "message Mum I'm running late" to Message(null, "Mum I'm running late"),
        "text Mum I'm running late" to Message(SMS, "Mum I'm running late"),
        "WhatsApp Mum I'm running late" to Message(WHATSAPP, "Mum I'm running late"),
        "message to Mum" to Message(null, "Mum"),
        "text to Mum saying I'm late" to Message(SMS, "Mum saying I'm late"),
        "message Tony I'm late" to Message(null, "Tony I'm late"),
        "send a WhatsApp to Mum saying I'm late" to Message(WHATSAPP, "Mum saying I'm late"),
        "send a WhatsApp message to Mum saying I'm late" to Message(WHATSAPP, "Mum saying I'm late"),
        "send a message on Telegram to Mum saying I'm late" to Message(TELEGRAM, "Mum saying I'm late"),
        "send a message to Mum" to Message(null, "Mum"),
        "send Mum a Telegram saying I'm late" to Message(TELEGRAM, "Mum saying I'm late"),
        "send Mum a message saying I'm late" to Message(null, "Mum saying I'm late"),
        "tell Mum that I'm late" to Message(null, "Mum that I'm late"),
        "send a message" to Message(null, ""),
        "send a text message" to Message(SMS, ""),
    )

    @Test
    fun call() = check(
        "call Mum" to Call("Mum", null),
        "Can you call Mum please" to Call("Mum please", null),
        "ring the plumber" to Call("the plumber", null),
        "phone Dave at work" to Call("Dave", Line.WORK),
        "call Dave on his mobile" to Call("Dave", Line.MOBILE),
        "call Dave's work number" to Call("Dave", Line.WORK),
        "give Mum a call" to Call("Mum", null),
        "make a call" to Call("", null),
        "call" to Call("", null),
        "dial 0412 345 678" to Call("0412 345 678", null),
        "take a note call the plumber" to Note("call the plumber"),
        "message Mum call me" to Message(null, "Mum call me"),
        "caller" to Unknown,
        "play Call Me Maybe" to Play("Call Me Maybe"),
    )

    @Test
    fun playlists() = check(
        "playlists" to Playlist("", pick = true),
        "show my playlists" to Playlist("", pick = true),
        "Show me my playlists" to Playlist("", pick = true),
        "play a playlist" to Playlist("", pick = true),
        "show the playlist road trip" to Playlist("road trip", pick = true),
        "pick something from my road trip playlist" to Playlist("road trip", pick = true),
        "play my road trip playlist" to Playlist("road trip", pick = false),
        "play playlist road trip" to Playlist("road trip", pick = false),
        "put on the playlist called road trip" to Playlist("road trip", pick = false),
        "play playlisted" to Play("playlisted"),
        "search for full playlists" to FindPlaylist(""),
        "search playlists" to FindPlaylist(""),
        "search playlists for christmas carols" to FindPlaylist("christmas carols"),
        "search for a playlist of 80s road trip songs" to FindPlaylist("80s road trip songs"),
        "find me a dire straits playlist" to FindPlaylist("dire straits"),
        "search youtube for hamilton full playlist" to FindPlaylist("hamilton"),
        "play search playlist horsies" to FindPlaylist("horsies"),
        "play the full playlist of Hamilton" to FindPlaylist("Hamilton"),
        "find playlists for road trips on youtube" to FindPlaylist("road trips"),
        "search for horsies" to Videos("horsies", isChannel = false),
        "find my playlists" to Unknown,
        "play some jazz" to Play("some jazz"),
    )

    private val contacts = listOf("Mum", "Dave Smith", "Dave Jones", "Diane Black", "The Plumber").map { Contact(it, listOf(Contact.Number("1", Line.HOME, false), Contact.Number("2", Line.MOBILE, false))) }

    @Test
    fun whoIsCalled() {
        fun called(said: String) = contactsCalled(said, contacts).map { it.name }
        assertEquals(listOf("Mum"), called("mum"))
        assertEquals(listOf("Dave Smith", "Dave Jones"), called("Dave"))
        assertEquals(listOf("Dave Jones"), called("dave jones"))
        assertEquals(listOf("Diane Black"), called("Dianne"))
        assertEquals(listOf("The Plumber"), called("the plumber"))
        assertEquals(emptyList<String>(), called("Gertrude"))
        assertEquals("2", contacts[0].number(null)?.number)
        assertEquals("1", contacts[0].number(Line.HOME)?.number)
        assertEquals(null, contacts[0].number(Line.WORK))
        assertEquals("3", Contact("Al", listOf(Contact.Number("2", Line.MOBILE, false), Contact.Number("3", null, true))).number(null)?.number)
        assertEquals("0412345678", numberOrNull("0412 345 678"))
        assertEquals("+61399991234", numberOrNull("+61 3 9999-1234"))
        for (not in listOf("Mum", "", "12", "4 non blondes")) assertEquals(null, numberOrNull(not))
    }

    @Test
    fun whichOneIsPicked() {
        val songs = listOf("Play all of it", "Dire Straits - Sultans Of Swing (Official Music Video)", "Let It Go (sung by Goofy)", "Let It Go But It's Donald Duck", "99 Problems")
        for ((said, at) in listOf("sultans of swing" to 1, "play Sultans" to 1, "all of it" to 0, "goofy" to 2, "let it go donald duck" to 3, "number two" to 1, "the third one" to 2, "5" to 4, "99 problems" to 4)) assertEquals(said, at, picked(said, songs))
        for (said in listOf("let it go", "bohemian rhapsody", "", "number nine")) assertEquals(said, null, picked(said, songs))
    }

    @Test
    fun titlesAreShortened() {
        assertEquals("Dire Straits - Sultans Of Swing", shortened("Dire Straits - Sultans Of Swing (Official Music Video)"))
        assertEquals("It's Corn - Songify This ft. Tariq", shortened("It's Corn - Songify This ft. Tariq [Remix]"))
        assertEquals("(Untitled)", shortened("(Untitled)"))
        assertEquals("Smooth Jazz Saxophone Music - Cool Cafe…", shortened("Smooth Jazz Saxophone Music - Cool Cafe Vibes • Relaxing Saxophone Instrumental"))
    }

    @Test
    fun help() = check(
        "help" to Help,
        "Can you help me?" to Help,
        "what can I say" to Help,
        "What can you do?" to Help,
        "what are my options" to Help,
        "play Help" to Play("Help"),
        "message Mum help" to Message(null, "Mum help"),
        "take a note help Dad move" to Note("help Dad move"),
        "help Dad move" to Unknown,
    )

    @Test
    fun anythingElseIsNotGuessedAt() = check(
        "what's the weather" to Unknown,
        "" to Unknown,
        "player one" to Unknown,
        "notable people" to Unknown,
        "texture" to Unknown,
    )

    private val chats = listOf(
        Chat("1", "Mum", WHATSAPP, 50), Chat("2", "Mum", SMS, 90), Chat("3", "Mum and Dad", WHATSAPP, 10),
        Chat("4", "Chris O'Brien", TELEGRAM, 40), Chat("5", "Chris Smith 🏄", SMS, 60), Chat("6", "Diane", WHATSAPP, 5),
        Chat("7", "Jo", SMS, 1), Chat("8", "Jo and the kids", SMS, 99),
    )

    private fun address(said: String) = (parse(said) as Message).address(chats).let { Triple(it.chat?.id, it.service, it.text) }

    @Test
    fun namesEndWhereAKnownNameEnds() {
        // Same name on two services: the one used last, unless one was named.
        assertEquals(Triple("2", null, "I'm running late"), address("message Mum I'm running late"))
        assertEquals(Triple("1", WHATSAPP, "I'm running late"), address("message Mum on WhatsApp saying I'm running late"))
        assertEquals(Triple("1", WHATSAPP, "I'm running late"), address("tell Mum I'm running late on WhatsApp"))
        assertEquals(Triple("1", WHATSAPP, "I'm late"), address("WhatsApp Mum that I'm late"))
        assertEquals(Triple("3", null, "see you soon"), address("message Mum and Dad see you soon"))
        assertEquals(Triple("5", null, "hello"), address("message Chris hello"))
        assertEquals(Triple("4", null, "hello"), address("message Chris O'Brien hello"))
        assertEquals(Triple("4", TELEGRAM, ""), address("send Chris a Telegram"))
        assertEquals(Triple("6", null, "on my way"), address("message Dianne on my way"))
        // A busier chat whose name only starts the same doesn't take its place.
        assertEquals(Triple("7", null, "are you up"), address("message Jo are you up"))
    }

    /** Answers to "Who to?". */
    @Test
    fun whoToCanBeAnsweredInManyWays() {
        fun answered(answer: String, asked: String = "send a message") = (parse(asked) as Message).sentTo(answer).address(chats).let { Triple(it.chat?.id, it.service, it.text) }
        for (answer in listOf("Mum", "to Mum", "To Mum.", "text Mum", "message to Mum")) assertEquals(answer, "2", answered(answer).first)
        for (answer in listOf("Mum on WhatsApp", "to Mum on WhatsApp", "WhatsApp Mum")) assertEquals(answer, Triple("1", WHATSAPP, ""), answered(answer))
        assertEquals(Triple("1", WHATSAPP, "I'm late"), answered("WhatsApp Mum that I'm late"))
        // The one named first stays.
        assertEquals(Triple("1", WHATSAPP, ""), answered("text Mum", asked = "send a WhatsApp"))
        assertEquals(Triple(null, null, ""), answered("WhatsApp"))
    }

    @Test
    fun anUnknownNameIsNeverSwappedForAnother() {
        assertEquals(Addressed(null, "Joe", null, ""), (parse("message Joe saying hi") as Message).address(chats))
        assertEquals(Addressed(null, "Diane", TELEGRAM, ""), (parse("message Diane on Telegram saying hi") as Message).address(chats))
        assertEquals(null, address("message").first)
    }
}
