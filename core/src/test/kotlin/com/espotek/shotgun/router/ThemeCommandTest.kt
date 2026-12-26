package com.espotek.shotgun.router

import com.espotek.shotgun.router.Command.Gemini
import com.espotek.shotgun.router.Command.ListThemes
import com.espotek.shotgun.router.Command.Message
import com.espotek.shotgun.router.Command.Navigate
import com.espotek.shotgun.router.Command.Note
import com.espotek.shotgun.router.Command.Play
import com.espotek.shotgun.router.Command.SetTheme
import com.espotek.shotgun.router.Command.StepTheme
import com.espotek.shotgun.router.Command.Thread
import com.espotek.shotgun.router.Command.Unknown
import org.junit.Assert.assertEquals
import org.junit.Test

class ThemeCommandTest {

    private val themes = listOf(
        ThemeName("tui", "Terminal", listOf("T3 TUI", "green screen")),
        ThemeName("everyday", "Everyday"),
        ThemeName("sprinkles", "Sprinkle Party"),
        ThemeName("night-drive", "Night Drive", listOf("K.I.T.T.")),
        ThemeName("cafe", "Café Racer"),
        ThemeName("two", "Track 2"),
    )

    /** Each of [said] changes to the theme [id]. */
    private fun sets(id: String, vararg said: String) = said.forEach {
        val command = Command.parse(it, themes)
        assertEquals("$it: $command", listOf(id), (command as? SetTheme)?.among?.map(ThemeName::id))
    }

    private fun check(vararg cases: Pair<String, Command>) = cases.forEach { (said, wanted) -> assertEquals(said, wanted, Command.parse(said, themes)) }

    @Test
    fun itsNameAfterTheme() = sets(
        "sprinkles",
        "set theme sprinkle party", "Set theme Sprinkle Party.", "set the theme to sprinkle party", "change theme to sprinkle party",
        "change the theme to Sprinkle Party please", "switch theme to sprinkle party", "switch the theme over to sprinkle party",
        "hey, can you set my theme to sprinkle party", "set skin sprinkle party", "change the look to sprinkle party", "set theme: sprinkle party",
        "set theme to the sprinkle party one", "set theme two sprinkle party", "theme sprinkle party", "make the theme sprinkle party",
    )

    @Test
    fun itsNameBeforeTheme() = sets(
        "sprinkles",
        "switch to the sprinkle party theme", "use the sprinkle party theme", "use sprinkle party theme", "switch to the sprinkle party skin",
        "switch back to the sprinkle party look", "change to sprinkle party theme", "I want the sprinkle party theme", "sprinkle party theme",
        "switch to sprinkle party", "set it to the sprinkle party theme",
    )

    @Test
    fun withItsFirstWordMisheard() {
        sets("tui", "that theme terminal", "sit theme terminal", "it's the theme terminal", "head theme to terminal")
        check(
            "play a theme everyday" to Play("a theme everyday"),
            "message Mum the theme is everyday" to Message(null, "Mum the theme is everyday"),
            "take a note theme park everyday" to Note("theme park everyday"),
        )
    }

    /** Each of these is what speech recognition made of it on Android 14, or near it. */
    @Test
    fun itsNameMisheard() {
        val shipped = listOf(ThemeName("quest", "Quest"), ThemeName("topo", "Topo"), ThemeName("tui", "Terminal", listOf("t3tui", "tui")), ThemeName("tapedeck", "Tape Deck"))
        fun hears(said: String) = (Command.parse(said, shipped) as? SetTheme)?.among?.map(ThemeName::id)
        assertEquals(listOf("quest"), hears("set the inquest"))
        assertEquals(listOf("quest"), hears("set themequest"))
        assertEquals(listOf("quest"), hears("set the quest"))
        assertEquals(listOf("quest"), hears("set the request"))
        assertEquals(listOf("topo"), hears("set theme tofu"))
        assertEquals(listOf("tapedeck"), hears("set theme tape dick"))
        // Still nothing of the kind.
        for (said in listOf("set theme jungle", "set theme midnight")) assertEquals(said, emptyList<String>(), hears(said))
        for (said in listOf("set the table", "set a timer for ten minutes", "set the alarm")) assertEquals(said, Unknown, Command.parse(said, shipped))
    }

    @Test
    fun byItsIdOrAnotherName() {
        sets("sprinkles", "set theme sprinkles")
        sets("night-drive", "set theme night drive", "set theme KITT", "set theme K I T T")
        sets("tui", "set theme tui", "set theme T U I", "set theme green screen", "set theme terminal")
        sets("cafe", "set theme cafe racer", "set theme café racer")
    }

    @Test
    fun bySomeOfItsWords() {
        sets("sprinkles", "set theme party", "use the party theme", "party mode", "turn on party mode", "switch to party mode", "turn party mode on", "go to party mode", "the party theme please")
        sets("night-drive", "set theme night", "night mode")
        sets("cafe", "use the racer theme")
    }

    @Test
    fun asSpeechRecognitionWritesIt() {
        sets("sprinkles", "set team sprinkle party", "said theme sprinkle party", "set the team to sprinkle party", "set scene sprinkle party", "set theme sprinkled party",
            "set theme sprinkle potty", "set theme sprinkled", "change theme to sprinkles party", "set seems sprinkle party", "switch to the sprinkle party team", "team sprinkle party")
        sets("tui", "set theme tea three tui", "set theme T3 TUI", "set team tee 3 tui", "set theme t 3 t u i", "set theme tea tree tui", "set theme terminals", "set theme term in all")
        sets("everyday", "set theme every day", "set theme everyday", "set theme ever day")
        sets("two", "set theme track two", "set theme track to", "use the track too theme")
    }

    @Test
    fun noneNamed() = listOf(
        "set theme", "set the theme", "change theme", "change the theme", "change my theme please", "switch themes", "theme", "set team", "set another theme", "use a different theme", "set a new skin", "set theme to",
    ).forEach { check(it to SetTheme("", emptyList())) }

    @Test
    fun oneThereIsnt() = check(
        "set theme spooky castle" to SetTheme("spooky castle", emptyList()),
        "change the theme to spooky castle" to SetTheme("spooky castle", emptyList()),
        "switch to the spooky castle theme" to SetTheme("spooky castle", emptyList()),
        "use the Star Wars skin" to SetTheme("Star Wars", emptyList()),
        // Nearly a name, but it would be the wrong one.
        "set theme light" to SetTheme("light", emptyList()),
        "set theme pool party" to SetTheme("pool party", emptyList()),
        "set theme yesterday" to SetTheme("yesterday", emptyList()),
        "set theme rainy day" to SetTheme("rainy day", emptyList()),
    )

    @Test
    fun severalItCouldBe() {
        val parties = listOf(ThemeName("sprinkles", "Sprinkle Party"), ThemeName("pool", "Pool Party"), ThemeName("tui", "Terminal"))
        assertEquals(SetTheme("party", parties.take(2)), Command.parse("set theme party", parties))
        assertEquals(SetTheme("party", parties.take(2)), Command.parse("party mode", parties))
        assertEquals(SetTheme("pool party", listOf(parties[1])), Command.parse("set theme pool party", parties))
        // One that answers to the word itself comes before those that only have it in their name.
        val named = parties + ThemeName("disco", "Disco", listOf("party"))
        assertEquals(SetTheme("party", listOf(named.last())), Command.parse("party mode", named))
    }

    @Test
    fun oneAfterAnother() = check(
        "next theme" to StepTheme(1), "the next theme" to StepTheme(1), "next theme please" to StepTheme(1), "go to the next theme" to StepTheme(1),
        "switch to the next theme" to StepTheme(1), "set theme to next" to StepTheme(1), "set theme to the next one" to StepTheme(1), "next team" to StepTheme(1), "next skin" to StepTheme(1),
        "previous theme" to StepTheme(-1), "Previous theme." to StepTheme(-1), "last theme" to StepTheme(-1), "go back to the previous theme" to StepTheme(-1), "change to the previous theme" to StepTheme(-1),
    )

    @Test
    fun whichThereAre() = listOf(
        "what themes are there", "What themes are there?", "which themes do I have", "what themes do you have", "what themes can I use", "what other themes are there",
        "list themes", "list the themes", "show me the themes", "what are the themes", "themes", "what teams are there", "tell me what themes there are", "what themes have you got",
    ).forEach { check(it to ListThemes) }

    /** Songs, and other things with one of the words in them. */
    @Test
    fun othersAreLeftAlone() = check(
        "play the Star Wars theme" to Play("the Star Wars theme"),
        "play the sprinkle party theme" to Play("the sprinkle party theme"),
        "play party mode" to Play("party mode"),
        "put on the party song" to Play("the party song"),
        "put on the party theme" to Play("the party theme"),
        "put on some party music" to Play("some party music"),
        "listen to the night drive theme" to Play("the night drive theme"),
        "play theme from Shaft" to Play("theme from Shaft"),
        "play next" to Play("next"),
        "take a note change the theme" to Note("change the theme"),
        "take a note set theme sprinkle party" to Note("set theme sprinkle party"),
        "tell Mum about the party theme" to Message(null, "Mum about the party theme"),
        "tell the team I'm late" to Message(null, "the team I'm late"),
        "go to the party" to Navigate("the party", MapApp.GOOGLE_MAPS),
        "take me to Night Drive" to Navigate("Night Drive", MapApp.GOOGLE_MAPS),
        "open a T3 thread about the party theme" to Thread("the party theme"),
        "ask Gemini to set the theme" to Gemini(alone = false),
    )

    /** They begin and end as "make it the … theme" does. */
    @Test
    fun aThemeThereIsntTakesNothingFromTheOthers() = check(
        "make a note book the car in for a look" to Note("book the car in for a look"),
        "make a note about the new theme" to Note("the new theme"),
        "make a T3 thread about the party theme" to Thread("the party theme"),
        "make a thread about fixing the theme" to Thread("fixing the theme"),
        "use Waze to go to New Look" to Navigate("New Look", MapApp.WAZE),
        "change the theme to John 3:16" to SetTheme("John 3:16", emptyList()),
    )

    @Test
    fun shortOnesCountOnlyForAThemeThereIs() = check(
        "dark mode" to Unknown, "flight mode" to Unknown, "light mode" to Unknown, "Depeche Mode" to Unknown, "Star Wars theme" to Unknown, "turn on quiet mode" to Unknown,
        "switch to the radio" to Unknown, "sprinkled party mode" to Unknown, "set the team meeting" to Unknown, "change the scene outside" to Unknown, "what teams are playing tonight" to Unknown,
        "theme from Shaft" to Unknown, "same team" to Unknown, "take a look" to Unknown, "the mode" to Unknown, "next song" to Unknown,
    )

    @Test
    fun withoutThemesNothingIsNamed() {
        assertEquals(Unknown, Command.parse("party mode", emptyList()))
        assertEquals(SetTheme("party", emptyList()), Command.parse("set theme party", emptyList()))
    }

    @Test
    fun anAnswerToWhichTheme() {
        fun answer(said: String) = themesCalled(said, themes).map { it.id }
        assertEquals(listOf("sprinkles"), answer("the party one please"))
        assertEquals(listOf("sprinkles"), answer("Sprinkle Party"))
        assertEquals(listOf("tui"), answer("terminal"))
        assertEquals(emptyList<String>(), answer("the"))
        assertEquals(emptyList<String>(), answer(""))
        assertEquals(emptyList<String>(), answer("🎉"))
    }
}
