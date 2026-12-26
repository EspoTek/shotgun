package com.espotek.shotgun.stage

import com.espotek.shotgun.live.Live
import com.espotek.shotgun.live.State
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.longOrNull

/** What goes between a page and the app, as JSON text. assets/sdk/shotgun.js is the page's end of it. */
internal object Bridge {
    /** The object a page finds in its window. Only the app's own pages are given it. */
    const val NAME = "shotgunBridge"

    /** Far more than a page has to say, in letters. */
    private const val LONGEST = 4096

    fun state(state: State) = """{"state":${Live.json.encodeToString(State.serializer(), state)}}"""
    fun level(level: Float) = """{"level":$level}"""
    fun leaving(ms: Long) = """{"leaving":$ms}"""
    fun reply(id: Long, error: String?) = JsonObject(mapOf("reply" to JsonPrimitive(id), "error" to JsonPrimitive(error))).toString()

    sealed interface FromPage {
        /** It is listening: tell it all there is, now. */
        data object Hello : FromPage

        /** It has drawn itself, so it can be seen. */
        data object Ready : FromPage
        data class Do(val id: Long, val name: String, val arg: JsonElement?) : FromPage
    }

    /** Null for what no shotgun.js sends: a page can post what it likes. Main thread only, whose stack has room for [LONGEST] brackets in one another. */
    fun parseOrNull(text: String): FromPage? {
        if (text.length > LONGEST) return null
        val message = try {
            Live.json.parseToJsonElement(text) as? JsonObject
        } catch (_: SerializationException) {
            null
        } ?: return null
        val name = (message["do"] as? JsonPrimitive)?.contentOrNull
        val id = (message["id"] as? JsonPrimitive)?.longOrNull
        return when {
            "hello" in message -> FromPage.Hello
            "ready" in message -> FromPage.Ready
            name != null && id != null -> FromPage.Do(id, name, message["arg"].takeIf { it != JsonNull })
            else -> null
        }
    }
}
