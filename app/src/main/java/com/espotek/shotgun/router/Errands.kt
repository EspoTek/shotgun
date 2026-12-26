package com.espotek.shotgun.router

import android.content.pm.PackageManager
import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.live.Asked
import com.espotek.shotgun.live.Kind
import com.espotek.shotgun.themes.Theme
import com.espotek.shotgun.voice.Outcome
import com.espotek.shotgun.voice.Talk

/** Hands each command to whatever does it, after asking for what was left out. */
internal class Errands(private val app: App) {

    /** An app that does the work, as it is shown. */
    private class Doer(val name: String, val packageName: String)

    private val newPipe = Doer("NewPipe", MediaApp.NEWPIPE.packageName)
    private val bible = Doer("Bible", MediaApp.BIBLE.packageName)
    private val gemini = Doer("Gemini", "com.google.android.apps.bard")
    private val t3 = Doer("T3 Code", "com.t3tools.t3code")
    private val Service.doer
        get() = when (this) {
            Service.WHATSAPP -> Doer("WhatsApp", "com.whatsapp")
            Service.TELEGRAM -> Doer("Telegram", "org.telegram.messenger")
            Service.SMS -> Doer("Messages", "com.google.android.apps.messaging")
        }

    suspend fun carryOut(command: Command, talk: Talk): Outcome = when (command) {
        is Command.Play -> talk.play(command.what)
        is Command.Bible -> talk.playBible(command.passage)
        is Command.Message -> talk.message(command)
        is Command.Navigate -> talk.directions(command)
        is Command.Thread -> talk.openThread(command.about)
        is Command.Note -> talk.takeNote(command.text)
        Command.StopAlarm -> talk.stopTheAlarm()
        is Command.Gemini -> talk.toGemini(command)
        is Command.SetTheme -> talk.setTheme(command)
        is Command.StepTheme -> talk.stepTheme(command.by)
        Command.ListThemes -> talk.listThemes()
        Command.Unknown -> error("A command that wasn't understood is never carried out")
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
        val message = to.address(link.chats())
        val chat = message.chat ?: throw CantDo("I can't find ${message.called} in your ${message.service?.let { "${it.title} " }.orEmpty()}chats.")
        val label = "${chat.service.title} to ${chat.name}"
        asked = asked(Kind.MESSAGE, label, chat.service.doer, chat.name)
        val words = message.text.ifEmpty { ask("What should I say to ${chat.name}?") }
        // Said back with the full name: a misheard message to the wrong person can't be taken back.
        if (!agreed("$label: $words${if (words.last() in ".?!") "" else "."} Send it?")) throw CantDo("Not sent.")
        working(words)
        return surely {
            link.send(chat, words)
            Outcome("Sent.", isSaid = true, record = words)
        }
    }

    private suspend fun Talk.directions(said: Command.Navigate): Outcome {
        val doer = when (said.app) {
            MapApp.GOOGLE_MAPS -> Doer(said.app.title, "com.google.android.apps.maps")
            MapApp.WAZE -> Doer(said.app.title, "com.waze")
        }
        asked = asked(Kind.NAVIGATE, said.app.title, doer, said.place)
        val to = if (said.place.isEmpty()) said.copy(place = ask("Where to?")) else said
        asked = asked(Kind.NAVIGATE, said.app.title, doer, to.place)
        navigate(app, to) { tell("Unlock your phone, and I'll start directions to ${to.place}.") }
        return Outcome(to.place)
    }

    private suspend fun Talk.openThread(said: String): Outcome {
        asked = asked(Kind.THREAD, "T3", t3, said)
        val webhook = app.settings.t3Webhook.ifEmpty { throw CantDo("On your phone, open Shotgun's settings and add your T3 address.") }
        val about = said.ifEmpty { ask("What's the thread about?") }
        asked = asked(Kind.THREAD, "T3", t3, about)
        working(about)
        return surely {
            T3(webhook).open(about)
            Outcome("T3 thread started: $about", isSaid = true, record = about)
        }
    }

    private suspend fun Talk.takeNote(said: String): Outcome {
        asked = asked(Kind.NOTE, "Note", subject = said)
        val note = said.ifEmpty { ask("What's the note?") }
        asked = asked(Kind.NOTE, "Note", subject = note)
        CarNotes.save(app, note)
        return Outcome("Saved: $note", isSaid = true, record = note)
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

/** What the installed themes answer to. */
internal fun App.themeNames(): List<ThemeName> = themes.installed.value.map { ThemeName(it.id, it.manifest.name, it.manifest.say) }
