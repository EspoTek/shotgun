package com.espotek.shotgun.stage

import com.espotek.shotgun.App
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.voice.Mic
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive

/** Whoever shows a [Stage]: the car's screen, or the phone's. */
interface Host {
    val mic: Mic

    /** `leave`. */
    fun leave()

    /** `map`: to the one there is, or a new one. */
    fun openMap()

    /** `settings`. */
    fun openSettings()
}

/** Does what a page asks for with `car.do`: docs/THEMES.md lists it all. Main thread only. */
class Actions(private val app: App) {
    /** Where the last conversation was started: it may still be going. */
    var startedBy: Host? = null
        private set

    /** Listens for a command at [host], dropping one that is under way. */
    fun listen(host: Host) {
        // First of all: a host that may not listen says so here.
        val mic = host.mic
        startedBy = host
        app.conversation.listen(mic)
    }

    /** Throws [CantDo] with the reason when it can't. */
    fun perform(name: String, arg: JsonElement?, host: Host) {
        when (name) {
            "listen" -> listen(host)
            "finish" -> app.conversation.finish()
            "cancel" -> app.conversation.cancel()
            "answer" -> app.conversation.answer(words(name, arg))
            "say" -> say(words(name, arg), host)
            "theme" -> app.themes.use(words(name, arg))
            "media" -> app.sources.media(words(name, arg))
            "stopAlarm" -> say("stop the alarm", host)
            "dismiss" -> app.messages.dismiss()
            "leave" -> host.leave()
            "map" -> host.openMap()
            "settings" -> host.openSettings()
            else -> throw CantDo("There is no \"$name\" to do.")
        }
    }

    private fun say(said: String, host: Host) {
        startedBy = host
        // Only for a question, which most of what is asked for this way never has.
        app.conversation.say(said) { host.mic.open() }
    }

    private fun words(name: String, arg: JsonElement?): String =
        (arg as? JsonPrimitive)?.takeIf { it.isString && it.content.isNotBlank() }?.content ?: throw CantDo("\"$name\" needs to be told what, in words.")
}
