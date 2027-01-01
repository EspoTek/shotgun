package com.espotek.shotgun.router

import android.content.pm.PackageManager
import android.telecom.TelecomManager
import android.util.Log
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Asked
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.phone.Permits
import com.espotek.shotgun.themes.Theme
import com.espotek.shotgun.voice.Outcome
import com.espotek.shotgun.voice.Talk
import kotlinx.coroutines.launch
import java.io.IOException

/** Hands each command to whatever does it, after asking for what was left out. */
internal class Errands(private val app: App) {

    /** An app that does the work, as it is shown. */
    private class Doer(val name: String, val packageName: String)

    private val newPipe = Doer("NewPipe", MediaApp.NEWPIPE.packageName)
    private val bible = Doer("Bible", MediaApp.BIBLE.packageName)
    private val gemini = Doer("Gemini", "com.google.android.apps.bard")
    private val claude = Doer("Claude", "com.anthropic.claude")
    private val t3 = Doer("T3 Code", "com.t3tools.t3code")
    private val Service.doer
        get() = when (this) {
            Service.WHATSAPP -> Doer("WhatsApp", "com.whatsapp")
            Service.TELEGRAM -> Doer("Telegram", "org.telegram.messenger")
            Service.SMS -> Doer("Messages", "com.google.android.apps.messaging")
        }

    suspend fun carryOut(command: Command, talk: Talk): Outcome = when (command) {
        is Command.Play -> talk.play(command.what)
        is Command.Resume -> talk.resume(command.what)
        is Command.Playlist -> talk.playlist(command)
        is Command.FindPlaylist -> talk.findPlaylist(command.of)
        is Command.Videos -> talk.videos(command)
        is Command.Call -> talk.call(command)
        is Command.Bible -> talk.playBible(command.passage)
        is Command.Message -> talk.message(command)
        is Command.Navigate -> talk.directions(command)
        is Command.OpenMap -> talk.openMap(command.app)
        Command.CloseMap -> talk.closeMap()
        is Command.Thread -> talk.openThread(command.about)
        is Command.Note -> talk.takeNote(command.text)
        Command.StopAlarm -> talk.stopTheAlarm()
        is Command.Gemini -> talk.toGemini(command)
        is Command.Ask -> talk.askClaude(command)
        is Command.SetTheme -> talk.setTheme(command)
        is Command.StepTheme -> talk.stepTheme(command.by)
        Command.ListThemes -> talk.listThemes()
        Command.Help, Command.Unknown -> error("The conversation answers $command itself")
    }

    private suspend fun Talk.play(said: String): Outcome {
        asked = asked(Kind.MUSIC, "Music", newPipe, said)
        val what = said.ifEmpty { ask("What should I play?") }
        asked = asked(Kind.MUSIC, "Music", newPipe, what)
        working("Finding $what…")
        val remote = MediaRemote.connect(app, MediaApp.NEWPIPE)
        try {
            return Outcome(remote.play(what))
        } finally {
            remote.close()
        }
    }

    private suspend fun Talk.resume(what: String): Outcome {
        asked = asked(Kind.MUSIC, "Resume", newPipe, what)
        if (what.isEmpty()) {
            working("Resuming…")
            app.sources.resumeOrNull()?.let { return Outcome(it) }
        } else {
            working("Finding $what…")
        }
        val remote = MediaRemote.connect(app, MediaApp.NEWPIPE)
        try {
            return Outcome(remote.resume(what))
        } finally {
            remote.close()
        }
    }

    private suspend fun Talk.playlist(said: Command.Playlist): Outcome {
        asked = asked(Kind.MUSIC, "Playlist", newPipe, said.name)
        working("Getting your playlists…")
        val remote = MediaRemote.connect(app, MediaApp.NEWPIPE)
        try {
            val lists = remote.children(MediaRemote.PLAYLISTS)
            val names = lists.map { it.title }
            val named = picked(said.name, names)
            // One that isn't the driver's own is somebody else's.
            if (named == null && said.name.isNotEmpty()) return findPlaylist(said.name)
            if (lists.isEmpty()) throw CantDo("There are no playlists in NewPipe.")
            val list = lists[named ?: choose("Which playlist?", names)]
            asked = asked(Kind.MUSIC, "Playlist", newPipe, list.title)
            working("Opening ${list.title}…")
            val songs = remote.children(list.id).ifEmpty { throw CantDo("There is nothing in ${list.title}.") }
            val song = if (said.pick && songs.size > 1) songs[maxOf(0, choose("Which one?", listOf(ALL_OF_IT) + shortNames(songs)) - 1)] else songs.first()
            working("Finding ${shortened(song.title)}…")
            return Outcome(remote.play(song))
        } finally {
            remote.close()
        }
    }

    private suspend fun Talk.findPlaylist(said: String): Outcome {
        asked = asked(Kind.MUSIC, "Playlist", newPipe, said)
        val of = said.ifEmpty { ask("A playlist of what?") }
        asked = asked(Kind.MUSIC, "Playlist", newPipe, of)
        working("Looking for playlists of $of…")
        val lists = playlistsAbout(of)
        val list = lists[choose("Which playlist?", shortNames(lists))]
        asked = asked(Kind.MUSIC, "Playlist", newPipe, list.title)
        working("Opening ${shortened(list.title)}…")
        val remote = MediaRemote.connect(app, MediaApp.NEWPIPE)
        try {
            remote.play(list)
            return Outcome(list.title)
        } finally {
            remote.close()
        }
    }

    private suspend fun Talk.videos(said: Command.Videos): Outcome {
        asked = asked(Kind.MUSIC, if (said.isChannel) "Channel" else "Search", newPipe, said.of)
        val of = said.of.ifEmpty { ask(if (said.isChannel) "Which channel?" else "What should I search for?") }
        working(if (said.isChannel) "Getting what's new from $of…" else "Searching for $of…")
        val remote = MediaRemote.connect(app, MediaApp.NEWPIPE)
        try {
            val (title, videos) = if (said.isChannel) remote.newestOf(of) else of to remote.videosAbout(of)
            asked = asked(Kind.MUSIC, if (said.isChannel) "Channel" else "Search", newPipe, title)
            val video = videos[choose("Which one?", shortNames(videos))]
            working("Finding ${shortened(video.title)}…")
            return Outcome(remote.play(video))
        } finally {
            remote.close()
        }
    }

    /** To be told apart too: the whole title where two are the same when they are short. */
    private fun shortNames(songs: List<MediaRemote.Item>): List<String> {
        val short = songs.map { shortened(it.title) }
        return songs.mapIndexed { i, song -> if (short.count { it == short[i] } == 1) short[i] else song.title }
    }

    /** Which of [names] the driver picks, by touching it or by saying it, which goes for those too that aren't on the screen just then. */
    private suspend fun Talk.choose(question: String, names: List<String>): Int {
        var from = 0
        var misses = 0
        while (true) {
            // One more than fit would otherwise have a page to itself, where "More" was.
            val isAll = names.size <= AT_ONCE + 1
            val shown = if (isAll) names else names.drop(from).take(AT_ONCE)
            val answer = ask(if (misses == 0) question else "Sorry, which one?", if (isAll) shown else shown + MORE)
            if (!isAll && answer.trimEnd('.').equals(MORE, ignoreCase = true)) {
                from = if (from + AT_ONCE < names.size) from + AT_ONCE else 0
                continue
            }
            // "The second one" is the second of those that are there to be seen.
            picked(answer, shown)?.let { return from + it }
            picked(answer, names)?.let { return it }
            if (++misses == 2) throw CantDo("I don't know which one you mean.")
        }
    }

    private suspend fun Talk.call(said: Command.Call): Outcome {
        val dialer = Doer("Phone", app.getSystemService(TelecomManager::class.java).defaultDialerPackage)
        asked = asked(Kind.CALL, "Call", dialer, said.to)
        if (!Permits(app).calls) throw CantDo("On your phone, open Shotgun's settings and let it make calls.")
        // The answer can be "call Mum" as well.
        val whom = if (said.to.isEmpty()) ask("Who do you want to call?").let { Command.parse(it, app.themeNames()) as? Command.Call ?: Command.Call(it, null) } else said
        val number = numberOrNull(whom.to)
        val name: String
        val dialled: String
        if (number != null) {
            name = whom.to
            dialled = number
        } else {
            val people = contactsCalled(whom.to, contacts(app)).ifEmpty { throw CantDo("I can't find ${whom.to} in your contacts.") }
            val who = people.singleOrNull() ?: people[choose("Which one?", people.map { it.name })]
            name = who.name
            dialled = who.number(whom.line)?.number ?: throw CantDo("There's no ${whom.line!!.name.lowercase()} number for ${who.name}.")
        }
        asked = asked(Kind.CALL, "Call", dialer, name)
        // Said before it rings, so that a press of the button is in time to stop the wrong one.
        working("Calling $name…")
        val isAloud = app.carFront.isThere && !app.carFront.callsThroughCar()
        tell(if (isAloud) "Calling $name. The car's Bluetooth isn't connected, so it will be on your phone's speaker." else "Calling $name.")
        startCall(app, dialled, aloud = isAloud)
        return Outcome("Calling $name")
    }

    private suspend fun Talk.playBible(said: BibleReference?): Outcome {
        asked = asked(Kind.BIBLE, "Bible", bible, said?.toString().orEmpty())
        // The answer can be "play John 3:16" as well.
        val passage = said ?: (Command.parse(ask("Which verse?"), app.themeNames()) as? Command.Bible)?.passage ?: throw CantDo("I don't know that verse.")
        asked = asked(Kind.BIBLE, "Bible", bible, passage.toString())
        working("Finding $passage…")
        return Outcome(BiblePlayer.play(app, app.scope, passage))
    }

    private suspend fun Talk.message(said: Command.Message): Outcome {
        asked = asked(Kind.MESSAGE, "Message", said.service?.doer)
        val token = app.settings.androidLinkToken.ifEmpty { throw CantDo("On your phone, open Shotgun's settings and add your Android Link token.") }
        val to = if (said.to.isEmpty()) said.sentTo(ask("Who to?")) else said
        working("Finding the chat…")
        val link = AndroidLink(app, token)
        val chats = link.chats()
        val first = to.address(chats)
        // Said in one go, with the words, or with a name that nobody has: that may be how the phone heard it.
        val better = if (said.to.isEmpty() || first.chat != null && first.text.isEmpty()) null else astra()?.let { Command.parse(it, app.themeNames()) as? Command.Message }
        val message = better?.address(chats)?.takeIf { it.chat != null } ?: first
        val chat = message.chat ?: throw CantDo("I can't find ${message.called} in your ${message.service?.let { "${it.title} " }.orEmpty()}chats.")
        val label = "${chat.service.title} to ${chat.name}"
        asked = asked(Kind.MESSAGE, label, chat.service.doer, chat.name)
        val words = message.text.ifEmpty { ask("What should I say to ${chat.name}?").let { answer -> astra() ?: answer } }
        // Said back with the full name: a misheard message to the wrong person can't be taken back.
        if (!agreed("$label: $words${if (words.last() in ".?!") "" else "."} Send it?")) throw CantDo("Not sent.")
        working(words)
        return surely {
            link.send(chat, words)
            Outcome("Sent.", isSaid = true, record = words)
        }
    }

    private suspend fun Talk.directions(said: Command.Navigate): Outcome {
        val doer = Doer(said.app.title, said.app.packageName)
        asked = asked(Kind.NAVIGATE, said.app.title, doer, said.place)
        val to = if (said.place.isEmpty()) said.copy(place = ask("Where to?")) else said
        asked = asked(Kind.NAVIGATE, said.app.title, doer, to.place)
        working("Opening ${said.app.title}…")
        navigate(app, to) { places ->
            val choice = if (places.size == 1) places.single() else places[choose("Which place?", places)]
            working("Starting Waze…")
            choice
        }
        return Outcome(to.place)
    }

    private suspend fun Talk.openMap(said: MapApp?): Outcome {
        val which = said ?: app.carFront.mapToOpen
        asked = asked(Kind.NAVIGATE, which.title, Doer(which.title, which.packageName))
        working("Opening ${which.title}…")
        openMap(app, which)
        return Outcome(which.title)
    }

    private suspend fun Talk.closeMap(): Outcome {
        val which = app.carFront.mapApp ?: throw CantDo("There is no map open in the car.")
        asked = asked(Kind.NAVIGATE, which.title, Doer(which.title, which.packageName))
        app.carFront.endDirections()
        return Outcome("Map closed.")
    }

    private suspend fun Talk.openThread(said: String): Outcome {
        asked = asked(Kind.THREAD, "T3", t3, said)
        val webhook = app.settings.t3Webhook.ifEmpty { throw CantDo("On your phone, open Shotgun's settings and add your T3 address.") }
        val about = said.ifEmpty { ask("What's the thread about?") }
        asked = asked(Kind.THREAD, "T3", t3, about)
        working(about)
        val recording = recording
        return surely {
            val heard = recording?.let { heardByAstra(it, HEAR_AGAIN_MS) }
            val better = (if (said.isEmpty()) heard else heard?.let { (Command.parse(it, app.themeNames()) as? Command.Thread)?.about })?.ifEmpty { null } ?: about
            T3(app, webhook, app.settings.t3Secret).open(better)
            Outcome("T3 thread started: $better", isSaid = true, record = better)
        }
    }

    private suspend fun Talk.takeNote(said: String): Outcome {
        asked = asked(Kind.NOTE, "Note", subject = said)
        val note = said.ifEmpty { ask("What's the note?") }
        asked = asked(Kind.NOTE, "Note", subject = note)
        val file = CarNotes.save(app, note)
        recording?.let { recording ->
            app.scope.launch {
                val heard = heardByAstra(recording, HEAR_AGAIN_MS) ?: return@launch
                val better = if (said.isEmpty()) heard else (Command.parse(heard, app.themeNames()) as? Command.Note)?.text.orEmpty()
                if (better.isEmpty()) return@launch Unit.also { Log.w(TAG, "Astra heard no note") }
                try {
                    CarNotes.rewrite(app, file, better)
                } catch (e: IOException) {
                    Log.w(TAG, "The note stays as the phone heard it", e)
                }
            }
        }
        return Outcome("Saved: $note", isSaid = true, record = note)
    }

    /**
     * What the driver said last, as Astra writes it down, for as long as that takes. Null when they press the button instead of waiting, or when it can't
     * be had: then what the phone heard has to do.
     */
    private suspend fun Talk.astra(): String? = recording?.let { recording ->
        working("Writing it down…")
        unlessPressed { heardByAstra(recording, again = emptyList()) }
    }

    /** What [recording] says, by Astra, who hears more than the phone does. Asked again after each of [again] while there is no answer, and then null. */
    private suspend fun heardByAstra(recording: ByteArray, again: List<Long>): String? = try {
        // The one in brackets is its way of saying that it couldn't make out a thing.
        untilAnswered(again) { Helper(app).hear(recording) }.takeUnless { it == "[unclear]" }
    } catch (e: IOException) {
        Log.w(TAG, "Astra didn't answer", e)
        null
    }

    private suspend fun Talk.stopTheAlarm(): Outcome {
        asked = asked(Kind.ALARM, "Alarm")
        working("Stopping…")
        stopAlarm(app)
        return Outcome("Alarm off.", isSaid = true)
    }

    private suspend fun Talk.toGemini(said: Command.Gemini): Outcome {
        asked = asked(Kind.GEMINI, "Gemini", gemini)
        working("Opening…")
        talkToGemini(app, { passOn(it, all = !said.alone) }, ::working)
        return Outcome("")
    }

    private suspend fun Talk.askClaude(said: Command.Ask): Outcome {
        // Of the same kind as Gemini, to a theme: somebody else who answers.
        if (said.isQuestion) asked = asked(Kind.GEMINI, "Claude", claude, said.said)
        val question = said.said.ifEmpty { ask("What do you want to know?") }
        working("Asking Claude…")
        return when (val reply = Helper(app).ask(question, said.isQuestion)) {
            is Helper.Reply.Says -> {
                asked = asked(Kind.GEMINI, "Claude", claude, question)
                Outcome(reply.text, isSaid = true)
            }
            is Helper.Reply.Means -> when (val meant = Command.parse(reply.command, app.themeNames())) {
                Command.Unknown, Command.Help, is Command.Ask, is Command.Gemini -> throw CantDo("Sorry, I can't do that.")
                else -> carryOut(meant, this)
            }
        }
    }

    private suspend fun Talk.setTheme(said: Command.SetTheme): Outcome {
        asked = asked(Kind.THEME, "Theme")
        val all = app.themeNames()
        val named = said.among.singleOrNull() ?: run {
            if (said.called.isNotEmpty() && said.among.isEmpty()) throw CantDo(noTheme(said.called, all))
            val offered = said.among.ifEmpty { all }
            val names = offered.map { it.name }
            val answer = ask(if (said.among.isEmpty()) "Which theme?" else "Which one: ${listed(names, "or")}?", names)
            val meant = themesCalled(answer, offered)
            if (meant.size > 1) throw CantDo("That could be ${listed(meant.map { it.name }, "or")}.")
            meant.firstOrNull() ?: throw CantDo(noTheme(answer, offered))
        }
        return changeTo(named.id, named.name)
    }

    private fun Talk.stepTheme(by: Int): Outcome {
        asked = asked(Kind.THEME, "Theme")
        val all = app.themes.installed.value
        if (all.size < 2) throw CantDo("There is no other theme.")
        val next: Theme = all[(all.indexOfFirst { it.id == app.themes.current.value.id } + by).mod(all.size)]
        return changeTo(next.id, next.manifest.name)
    }

    private fun Talk.changeTo(id: String, name: String): Outcome {
        asked = asked(Kind.THEME, "Theme", subject = name)
        app.themes.use(id)
        return Outcome(name)
    }

    private fun Talk.listThemes(): Outcome {
        asked = asked(Kind.THEME, "Theme")
        return Outcome(thereAre(app.themeNames()), isSaid = true)
    }

    private fun noTheme(called: String, themes: List<ThemeName>) = "There's no theme called $called. ${thereAre(themes)}"

    private fun thereAre(themes: List<ThemeName>) = "There ${if (themes.size == 1) "is" else "are"} ${listed(themes.map { it.name }, "and")}."

    private fun listed(names: List<String>, last: String) = if (names.size < 2) names.joinToString() else "${names.dropLast(1).joinToString()} $last ${names.last()}"

    private fun asked(kind: Kind, label: String, doer: Doer? = null, subject: String = "") = Asked(kind, label, doer?.name, doer?.let { icon(it.packageName) }, subject)

    /** Where a page finds the app's own icon; null for one that isn't on this phone. */
    private fun icon(packageName: String): String? = try {
        app.packageManager.getApplicationInfo(packageName, 0)
        "/_app/$packageName.png"
    } catch (_: PackageManager.NameNotFoundException) {
        null
    }
}

private const val TAG = "Errands"

/** A tunnel, or a change of network. */
private val HEAR_AGAIN_MS = listOf(5_000L, 20_000L)

private const val ALL_OF_IT = "Play all of it"
private const val MORE = "More"

/** Every theme has room for this many names of songs, next to the map too. */
private const val AT_ONCE = 5

/** What the installed themes answer to. */
internal fun App.themeNames(): List<ThemeName> = themes.installed.value.map { ThemeName(it.id, it.manifest.name, it.manifest.say) }
