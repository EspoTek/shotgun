package com.espotek.shotgun.router

/** One thing the voice button can do. Text that is empty was not said, and is asked for. */
sealed interface Command {
    /** Music, or the sound of a video, searched for in NewPipe, from its start. */
    data class Play(val what: String) : Command
    /** The same, from where it was left. When [what] is empty: whatever played last. */
    data class Resume(val what: String) : Command
    /** The playlist called [name], or one to be chosen: all of it, or with [pick] one thing out of it. */
    data class Playlist(val name: String, val pick: Boolean) : Command
    /** One to be chosen among all the playlists there are about [of], and then all of it. */
    data class FindPlaylist(val of: String) : Command
    /** One to be chosen among the videos about [of], or the newest of the channel [of]. */
    data class Videos(val of: String, val isChannel: Boolean) : Command
    /** [to] is a name or a number. [line] is which of their numbers, when that was said. */
    data class Call(val to: String, val line: Line?) : Command
    /** [passage] is null when the driver asked for a verse without saying which. */
    data class Bible(val passage: BibleReference?) : Command
    /** [to] still holds the name and the words together: only the chat list can tell where one ends. See [address]. */
    data class Message(val service: Service?, val to: String) : Command
    data class Navigate(val place: String, val app: MapApp) : Command
    /** Only the map, with nowhere to go. [app] is null when none was named: the one there is, or else the usual one. */
    data class OpenMap(val app: MapApp?) : Command
    /** The one on the car's screen, and the route with it. */
    data object CloseMap : Command
    data class Thread(val about: String) : Command
    data class Note(val text: String) : Command
    /** The one ringing now, never one set for later. */
    data object StopAlarm : Command
    /** It hears for itself what is wanted, which was said already unless its name was all there was ([alone]). */
    data class Gemini(val alone: Boolean) : Command
    /** For Claude to answer; or, unless it [isQuestion], to say first which of these was meant by it, as none of them fitted. */
    data class Ask(val said: String, val isQuestion: Boolean) : Command
    /** To the theme that [called] can mean, of those there are: [among] is empty for one there isn't. [called] is "" when none was named. */
    data class SetTheme(val called: String, val among: List<ThemeName>) : Command
    /** To the one after this in the list, or before it. */
    data class StepTheme(val by: Int) : Command
    data object ListThemes : Command
    /** What there is to say. */
    data object Help : Command
    data object Unknown : Command

    companion object {
        /**
         * What [said] asks for, with [themes] installed. Fixed phrases only, matched from the first word, so the
         * same words always do the same thing.
         */
        fun parse(said: String, themes: List<ThemeName>): Command {
            val text = said.trim().replace(Regex("\\s+"), " ").replace(politeness, "").trimEnd('.', '?', '!', ' ')
            gemini(text)?.let { return it }
            question(text)?.let { return it }
            if (asksForHelp.matches(text)) return Help
            // Before the themes: one of them answers to "map", and "switch to the map" isn't for that one.
            openMap(text)?.let { return it }
            val theme = theme(text, themes)
            val other = stopAlarm(text) ?: closeMap(text) ?: thread(text) ?: note(text) ?: call(text) ?: message(text) ?: navigate(text) ?: findPlaylist(text) ?: playlist(text) ?: videos(text) ?: resume(text) ?: play(text)
            // One there isn't may be no theme at all: "make a note book the car in for a look".
            val isDoubtful = theme is SetTheme && theme.among.isEmpty() && theme.called.isNotEmpty()
            val understood = if (isDoubtful) other ?: theme else theme ?: other
            // A theme there isn't, or nothing at all: it may be one that was misheard.
            if (understood == null || understood is SetTheme && understood.among.isEmpty() && understood.called.isNotEmpty()) {
                themeSoundingLike(text, themes)?.let { return SetTheme(it.name, listOf(it)) }
            }
            return understood ?: Unknown
        }

        private val politeness = Regex("^(?:(?:hey|hi|ok|okay|please|claude|can you|could you|would you|i want to|i'd like to)[, ]+)+", RegexOption.IGNORE_CASE)

        private fun pattern(regex: String) = Regex("^(?:$regex)$", RegexOption.IGNORE_CASE)

        /** The last group of the first of [patterns] that fits, trimmed; "" when nothing was said there. */
        private fun rest(text: String, vararg patterns: Regex): String? =
            patterns.firstNotNullOfOrNull { it.matchEntire(text) }?.groupValues?.last()?.trim(' ', ',', ':')

        // First, because what is asked of it can be anything, the other commands included.
        private val toGemini = Regex("^(?:(?:ask|tell|get|open|start|use|talk to|over to) )?(?:geminis?|jiminy|jimini)\\b(?:'s)?[ ,.:]*(.*)", RegexOption.IGNORE_CASE)

        private fun gemini(text: String) = toGemini.matchEntire(text)?.let { Gemini(alone = it.groupValues[1].isEmpty()) }

        // As it is said, and what speech recognition makes of the name.
        private const val CLAUDE = "(?:claude|clawed|claud|clod|cloud)"
        private val questions = arrayOf(
            pattern("(?:ask|tell) $CLAUDE(?: (?:about|to))?((?: |,|:).*)?"),
            pattern("(?:(?:ask|i have|i've got) )?(?:a )?question(?: for $CLAUDE)?((?: |,|:).*)?"),
        )

        private fun question(text: String) = rest(text, *questions)?.let { Ask(it, isQuestion = true) }

        /** What the first words after the button nearly always are when they come out as these: it was "add a note" each time on the owner's second drive. */
        fun likelier(said: String) = if (Regex("(?:i|and i) don'?t know\\.?", RegexOption.IGNORE_CASE).matches(said.trim().replace('’', '\''))) "add a note" else said

        private val asksForHelp = pattern("help(?: me)?|(?:what are )?(?:the |my |your )?(?:commands|options)|what (?:can|do) (?:i|you|we) (?:say|do|ask)(?: here)?")

        private const val THEME = "(?:themes?|theme's|skins?|looks?)"

        /** What speech recognition makes of "theme". Believed only when a theme there is comes with it, or nothing does. */
        private const val MISHEARD = "(?:teams?|team's|scenes?|seems?|seams?|steam)"
        private const val SET = "(?:set|said|sent|sat|change|switch|swap|make|use|pick|choose|select)"

        private val listsThemes = arrayOf(
            pattern("(?:tell me |show me )?(?:what|which)(?: other)? (?:$THEME|teams)(?: are there| there are| are (?:installed|available)| (?:do|can) (?:i|you|we) (?:have|use|choose|pick|set)| have (?:i|you|we) got| (?:i|you|we) have)?"),
            pattern("(?:(?:list|show|show me|tell me|name|read|read me|what are)(?: all)?(?: the| my| your)? )?(?:themes|skins)"),
        )
        private const val STEP = "(?:the )?(next|previous|last)"
        private val stepsTheme = pattern("(?:(?:go|skip|move|$SET)(?: back)?(?: to)? )?$STEP (?:$THEME|$MISHEARD)")
        private val step = pattern("$STEP(?: one)?")

        /** "set theme …", "change the theme to …", and "switch to the … theme", each with what was said for "theme". */
        private val setsTheme = pattern("$SET(?: the| my| your| a| an)?(?: ?other| new| different)? ($THEME|$MISHEARD)(?: back| over)?(?: to| too| two| 2| as)?((?: |,|:).*)?")
        private val setsToTheme = pattern("$SET(?: it)?(?: back| over)?(?: to)?(?: the| a| my)? (.+) ($THEME|$MISHEARD)")

        /** These may mean anything, unless it is a theme that they name. "Play" and "put on" are for music, whatever follows. */
        private val mayNameTheme = arrayOf(
            pattern("(?!(?:play|put on|listen to) )(?:(?:i want|give me|let's have|turn|go|activate|enable|start|enter|$SET)(?: it)?(?: back| over)?(?: to| on| into)? )?(.+) (?:mode|$THEME|$MISHEARD)(?: on)?"),
            pattern("(?:switch|change)(?: back| over)? to (.+)"),
            pattern("(?:$THEME|$MISHEARD)(?: to)? (.+)"),
            // "Set" is what goes missing or comes out as something else, being the first thing said.
            pattern("(?!(?:play|put on|listen to) )(?:[^ ]+ ){1,2}theme(?: to| too| two| 2)? (.+)"),
        )
        private val courtesy = Regex(" (?:please|thanks|thank you|now)$", RegexOption.IGNORE_CASE)

        private fun theme(said: String, themes: List<ThemeName>): Command? {
            val text = said.replace(courtesy, "")
            if (listsThemes.any { it.matches(text) }) return ListThemes
            stepsTheme.matchEntire(text)?.let { return stepped(it) }
            // The name comes after "theme" in one, and before it in the other.
            val named = setsTheme.matchEntire(text)?.destructured?.let { (theme, name) -> theme to name }
                ?: setsToTheme.matchEntire(text)?.destructured?.let { (name, theme) -> theme to name }
                ?: ("theme" to "").takeIf { text.equals("theme", ignoreCase = true) }
            if (named != null) {
                val called = named.second.trim(' ', ',', ':')
                val among = themesCalled(called, themes)
                if (among.isEmpty()) step.matchEntire(called)?.let { return stepped(it) }
                if (among.isNotEmpty() || called.isEmpty() || Regex(THEME, RegexOption.IGNORE_CASE).matches(named.first)) return SetTheme(called, among)
            }
            return mayNameTheme.firstNotNullOfOrNull { pattern ->
                pattern.matchEntire(text)?.groupValues?.last()?.let { called -> themesCalled(called, themes, exactly = true).ifEmpty { null }?.let { SetTheme(called, it) } }
            }
        }

        private fun stepped(match: MatchResult) = StepTheme(if (match.groupValues.last().equals("next", ignoreCase = true)) 1 else -1)

        private const val ALARM = "(?:the |my |that |this |an |all )?(?:the |my )?alarms?(?: clock)?"
        private const val STOP = "(?:dismiss|stop|cancel|silence|end|kill|mute|(?:turn|switch|shut) off)"
        private val stopsAlarm = Regex("(?:$STOP $ALARM|(?:turn|switch|shut) $ALARM off|$ALARM off)(?: now)?(?:,? please)?", RegexOption.IGNORE_CASE)

        private fun stopAlarm(text: String) = StopAlarm.takeIf { stopsAlarm.matches(text) }

        private const val MAP = "(?:the |my |that |this )?(?:maps?|${MapApp.SPOKEN}|navigation|navigating|directions|route|sat ?nav)"
        private const val CLOSE = "(?:close|hide|end|stop|exit|quit|cancel|kill|leave|get rid of|(?:turn|switch|shut) off)"
        private val closesMap = Regex("(?:$CLOSE $MAP|(?:turn|switch|shut) $MAP off)(?: now)?(?:,? please)?", RegexOption.IGNORE_CASE)

        private fun closeMap(text: String) = CloseMap.takeIf { closesMap.matches(text) }

        private const val THE_MAP = "(?:the |my |that |this )?(map|sat ?nav|${MapApp.SPOKEN})"
        private const val UP = "(?:(?:back )?(?:up|on)|back)"
        private const val NOW = "(?: again)?(?: now)?(?:,? please)?"
        private val opensMap = arrayOf(
            pattern("(?:(?:open|show|display|view|see|start|launch|bring|pull|get|give)(?: up| back)?(?: me)?|(?:turn|switch) on) $THE_MAP(?: $UP)?$NOW"),
            pattern("(?:(?:go|switch|return|get|take me)(?: back)?|back) to $THE_MAP$NOW"),
            pattern("(?:put|turn|switch) $THE_MAP $UP$NOW"),
            pattern("$THE_MAP$NOW"),
        )

        /** "Maps" is what Google Maps is called on the phone. "The map" can be either. */
        private fun openMap(text: String) = rest(text, *opensMap)?.let { called ->
            OpenMap(if (Regex("map|sat ?nav", RegexOption.IGNORE_CASE).matches(called)) null else MapApp.named(called))
        }

        // "T3" as speech recognition writes it.
        private const val T3 = "(?:t|tea|tee)[ -]?(?:3|three|free)(?: code)?"
        private const val THREAD = "(?:thread|threat|tread)"

        private val threads = arrayOf(
            pattern("(?:open|start|create|make|begin|launch)(?: up)?(?: an?| the)?(?: new)?(?: $T3)? $THREAD(?: (?:in|on|with|for) $T3)?(?: (?:about|to|for|saying|that says|asking|called))?((?: |,|:).*)?"),
            pattern("(?:ask|tell) $T3(?: (?:to|about))?((?: |,|:).*)?"),
            pattern("(?:(?:open|new|start) )?$T3(?: $THREAD)?(?: (?:about|to))?((?: |,|:).*)?"),
        )

        private fun thread(text: String) = rest(text, *threads)?.let(::Thread)

        private val notes = arrayOf(
            pattern("(?:take|make|write|save|add|create|leave|record|jot)(?: down)?(?: an?| this)?(?: new| quick)? note(?: to self)?(?: down)?(?: (?:that says|saying|that|to|of|about))?((?: |,|:).*)?"),
            pattern("(?:new )?note(?: to self| down)?(?: (?:that says|saying|that|to))?((?: |,|:).*)?"),
        )

        private fun note(text: String) = rest(text, *notes)?.let(::Note)

        private val calls = arrayOf(pattern("give (.+) a (?:call|ring)"), pattern("(?:(?:make|start|place) a (?:phone )?call(?: to)?|call|phone|dial|ring)( .*)?"))
        private val onLine = Regex(" (?:on|at|on (?:his|her|their|the)|at (?:his|her|their|the)) (${Line.SPOKEN})(?: (?:phone|number))?$|(?:'s)? (${Line.SPOKEN})(?: (?:phone|number))?$", RegexOption.IGNORE_CASE)

        private fun call(text: String): Command? {
            val said = rest(text, *calls) ?: return null
            val line = onLine.find(said)
            return Call(if (line == null) said else said.removeRange(line.range).trim(), line?.groupValues?.drop(1)?.first { it.isNotEmpty() }?.let(Line::named))
        }

        /** "send Mum a WhatsApp saying…" is "send a WhatsApp to Mum saying…". */
        private val nameFirst = pattern("send (?!an? )(.+?) (an? (?:(?:${Service.SPOKEN})(?: message)?|message|msg|dm))( .*)?")

        /** Each gives the service, in either of two places, and then the name and the words. */
        private val messages = arrayOf(
            // "send a WhatsApp to Mum saying…", "send a message on Telegram to Mum…"
            pattern("(?:send|write)(?: an?)?(?: new)?(?: (${Service.SPOKEN}))?(?: (?:message|msg|dm))?(?: (?:on|via|using|through|with|in) (${Service.SPOKEN}))?(?: to( .+))?"),
            // "message Mum…", "text Mum…", "WhatsApp Mum…", "tell Mum…", "message to Mum…"
            pattern("(?:(${Service.SPOKEN})|message|msg|tell)(?: to)?()((?: |,|:).*)?"),
        )

        private fun message(text: String): Command? {
            val said = nameFirst.replace(text, "send $2 to $1$3")
            val (first, second, to) = messages.firstNotNullOfOrNull { it.matchEntire(said) }?.destructured ?: return null
            return Message(first.ifEmpty { second }.ifEmpty { null }?.let(Service::named), to.trim(' ', ',', ':'))
        }

        private const val WITH = "(?:with|using|on|in|via|through|by)"
        private val routes = arrayOf(
            pattern("(?:navigate|drive|route)(?: me)?(?: (?:to|towards))?((?: |,|:).*)?"),
            pattern("(?:take|get|bring) me(?: to)?((?: |,|:).*)?"),
            pattern("(?:(?:get|give me|show me|find)(?: the)? )?directions(?: (?:to|for))?((?: |,|:).*)?"),
            pattern("(?:let's )?(?:go|head) to( .*)?"),
            pattern("(?:let's )?(?:go|head|get)(?: back)?( home)"),
        )
        private val byWhichApp = Regex("(?: $WITH)? (${MapApp.SPOKEN})(?= to |$)|^(?:(?:use|open) )?(${MapApp.SPOKEN})(?: (?:and|to))? ", RegexOption.IGNORE_CASE)

        private fun navigate(text: String): Command? {
            val named = byWhichApp.find(text)
            // "Waze to the airport": the app's name is the verb.
            val without = if (named == null) text else text.removeRange(named.range).trim()
            val place = rest(without, *routes) ?: if (named?.range?.first == 0) without.removePrefix("to ") else return null
            val app = named?.groupValues?.drop(1)?.first { it.isNotEmpty() }?.let(MapApp::named) ?: MapApp.GOOGLE_MAPS
            return Navigate(place, app)
        }

        private const val OPENS = "(?:(?:pick|choose|play)(?: something| one| a song)? from|show|open|browse|list|see|view|pick|choose|what's on|what's in)"
        private const val SOME = "(?: me)?(?: my| the| a| all my| one of my)?"
        private val playlists = listOf(
            // What it does, and then the name, which comes on either side of the word.
            true to pattern("(?:$OPENS$SOME )?(?:my )?(?:playlists|play lists)()"),
            true to pattern("$OPENS$SOME (?:playlist|play list)(?: called| named)?( .*)?"),
            true to pattern("$OPENS$SOME (.+) (?:playlist|play list)"),
            false to pattern("(?:play|put on|start)$SOME (?:playlist|play list)(?: called| named)?( .*)?"),
            false to pattern("(?:play|put on|start)$SOME (.+) (?:playlist|play list)"),
        )

        /** Without a name there is one to be picked, and then something from it. */
        private fun playlist(text: String): Command? = playlists.firstNotNullOfOrNull { (pick, pattern) ->
            rest(text, pattern)?.let { name -> Playlist(name, pick = pick || name.isEmpty()) }
        }

        private const val LIST = "(?:playlist|play list)s?"
        private const val WHOLE = "(?: full| whole| entire| complete)?"
        private const val FINDS = "(?:(?:play|do|run)(?: an?| the)? )?(?:search(?: youtube| new ?pipe)?(?: for)?|find|get|look for|look up)(?: me)?(?: an?| the| some)?$WHOLE"
        private val anyPlaylists = arrayOf(
            pattern("$FINDS $LIST(?: (?:for|about|of|with|by|from|called|named))?( .*)?"),
            pattern("$FINDS (?!my )(.+?)$WHOLE $LIST"),
            pattern("(?:play|put on|start)(?: me)?(?: an?| the)? (?:full|whole|entire|complete) $LIST(?: (?:for|about|of|with|by|from|called|named))?( .*)?"),
        )

        private fun findPlaylist(text: String): Command? = rest(text, *anyPlaylists)?.let { FindPlaylist(it.replace(onNewPipe, "")) }

        private val channels = arrayOf(
            pattern("(?:play|put on|show|open|browse|list|see|view)(?: me)?(?: the| my)? channel(?: called| named)?( .*)?"),
            pattern("(?:play|put on|show|open|browse|list|see|view)(?: me)?(?: the)? (.+) channel"),
            pattern("(?:(?:play|show|list|see|view|what are)(?: me)? )?(?:the )?(?:latest|newest|recent|most recent|new)(?: videos?| ones?)? (?:from|by|on)( .+)"),
        )
        private val searches = arrayOf(
            pattern("(?:play|do|run)(?: me)?(?: an?| the)? search(?: for| about| of)?( .*)?"),
            pattern("search(?: (?:youtube|new ?pipe|videos|for videos))?(?: (?:for|about|of))?( .*)?"),
            pattern("(?:play|show|list|find|get)(?: me)?(?: some| the| a list of| lists? of)? (?:videos|clips)(?: (?:about|of|on|for|with|called))?( .*)?"),
        )

        private fun videos(text: String): Command? = rest(text, *channels)?.let { Videos(it, isChannel = true) } ?: rest(text, *searches)?.let { Videos(it, isChannel = false) }

        // With the accents that speech recognition gives to a CV.
        private val resumes = pattern("(?:r[eé]sum[eé]|(?:continue|carry on|keep)(?= (?:playing|listening to)(?: |$)))(?: playing| listening to)?( .*)?")
        private val whatPlayed = pattern("(?:it|this|that|(?:(?:the|my|this|that) )?(?:music|song|track|video|audio|playback|playlist|play list))?")
        private val whereLeft = Regex(" (?:from )?where (?:i|we) left(?: it)?(?: off)?$", RegexOption.IGNORE_CASE)
        /** Neither is NewPipe's to resume: a route, and one playlist out of all of them, which it doesn't know its place in. */
        private val notResumed = pattern("$MAP|.+ $LIST")

        private fun resume(text: String): Command? {
            val what = resumes.matchEntire(text)?.groupValues?.last()?.replace(onNewPipe, "")?.replace(whereLeft, "")?.trim() ?: return null
            return if (whatPlayed.matches(what)) Resume("") else Resume(what).takeUnless { notResumed.matches(what) || BibleReference.parseOrNull(what) != null }
        }

        private val plays = arrayOf(pattern("(?:play|put on|listen to)(?: me)?( .*)?"))
        private val reads = arrayOf(pattern("(?:play|put on|listen to|read|open)(?: me)?( .*)?"))
        private val bible = Regex("\\b(?:(?:in|from|on|with|using) )?(?:the |a |an |my )?(?:holy )?bible(?: app| verse| passage| chapter)?(?: from| of)?\\b", RegexOption.IGNORE_CASE)
        private val onNewPipe = Regex(" (?:on|in|from|with|using) (?:new ?pipe|youtube)(?: debug)?$", RegexOption.IGNORE_CASE)

        private fun play(text: String): Command? {
            val asked = rest(text, *reads) ?: text
            BibleReference.parseOrNull(asked.replace(bible, " ").trim())?.let { return Bible(it) }
            if (Regex("(?:the |a )?(?:holy )?bible(?: app| verse| passage| chapter)?(?: (?:in|from|on|with|using) the bible(?: app)?)?", RegexOption.IGNORE_CASE).matches(asked)) return Bible(null)
            // "Play something" is how the app itself offers it.
            return rest(text, *plays)?.replace(onNewPipe, "")?.let { Play(if (it.equals("something", ignoreCase = true)) "" else it) }
        }
    }
}

/** Where a message goes: the three services the Android Link hub sends through, under its own names for them. */
enum class Service(val id: String, val title: String) {
    WHATSAPP("whatsapp", "WhatsApp"), TELEGRAM("telegram", "Telegram"), SMS("sms", "Text");

    companion object {
        /** Every way they are said, for use in a pattern. */
        internal const val SPOKEN = "what'?s ?app|telegram|(?:google )?messages|sms|text(?: message)?"

        internal fun named(spoken: String): Service = when (spoken.lowercase().first()) {
            'w' -> WHATSAPP
            else -> if (spoken.lowercase() == "telegram") TELEGRAM else SMS
        }

        fun of(id: String): Service = entries.first { it.id == id }
    }
}

/** Which of somebody's numbers. */
enum class Line {
    MOBILE, HOME, WORK;

    companion object {
        internal const val SPOKEN = "mobile|cell|home|work|office"

        internal fun named(spoken: String): Line = when (spoken.lowercase()) {
            "home" -> HOME
            "work", "office" -> WORK
            else -> MOBILE
        }
    }
}

enum class MapApp(val title: String) {
    GOOGLE_MAPS("Google Maps"), WAZE("Waze");

    companion object {
        /** Speech recognition writes Waze as an ordinary word about as often as not. */
        internal const val SPOKEN = "waze|ways|wayz|waves|(?:google )?maps"

        internal fun named(spoken: String): MapApp = if (spoken.lowercase().startsWith("wa")) WAZE else GOOGLE_MAPS
    }
}
