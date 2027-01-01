package com.espotek.shotgun.themes

import com.espotek.shotgun.CantDo
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.decodeFromJsonElement
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull

/** theme.json, as docs/THEMES.md describes it. */
@Serializable
data class Manifest(
    val api: Int,
    val id: String,
    val name: String,
    val say: List<String> = emptyList(),
    val about: String = "",
    val author: String = "",
    val background: String,
    val swatch: List<String>,
    val internet: List<String> = emptyList(),
    val knobs: List<Knob> = emptyList(),
    val sounds: Sounds = Sounds(),
) {
    /** What a theme is called is how the driver asks for it, so no two can be called the same. */
    internal fun hasNameOf(other: Manifest) = id != other.id && name.equals(other.name, ignoreCase = true)

    companion object {
        /** [text], a theme.json, once it is known to be right. Throws [CantDo] with all that is wrong with it, a line for each. */
        fun read(text: String): Manifest {
            val json = try {
                // Some editors on Windows put a mark in front of the text, which isn't JSON.
                loose.parseToJsonElement(text.removePrefix("\uFEFF"))
            } catch (e: SerializationException) {
                throw CantDo("theme.json isn't JSON. ${e.message.orEmpty().lineSequence().first()}", e)
            } catch (e: StackOverflowError) {
                // It reads what is inside one another by calling itself.
                throw CantDo("theme.json is nested too deeply.", e)
            }
            if (json !is JsonObject) throw CantDo("theme.json has to be one object: { … }.")
            val wrong = mutableListOf<String>()
            Fields(json, "theme.json", wrong).checkManifest()
            if (wrong.isNotEmpty()) throw CantDo(wrong.joinToString("\n"))
            return loose.decodeFromJsonElement(json)
        }

        /** Keys nobody knows are for a later version, or the author's own. */
        private val loose = Json { ignoreUnknownKeys = true }
    }
}

/** Files of the theme's that the app plays: see voice/Cues.kt. It has silence for each that is null. */
@Serializable
data class Sounds(
    val listening: String? = null,
    val heard: String? = null,
    val working: String? = null,
    val done: String? = null,
    val message: String? = null,
    val connected: String? = null,
) {
    val files get() = listOfNotNull(listening, heard, working, done, message, connected)
}

@Serializable
data class Knob(
    val id: String,
    val type: String,
    val label: String,
    val default: JsonElement? = null,
    val min: Double? = null,
    val max: Double? = null,
    val step: Double? = null,
    val unit: String = "",
    val options: List<Option> = emptyList(),
) {
    @Serializable
    data class Option(val value: String, val label: String)

    /** [value] as it is kept, if it is one this knob can have. Throws [CantDo] saying what it takes instead. */
    fun accept(value: JsonElement): JsonElement {
        val given = value as? JsonPrimitive
        val text = given?.takeIf { it.isString }?.content
        return when (type) {
            "color" -> text?.let(::sixDigits)?.let(::JsonPrimitive) ?: throw CantDo("$label has to be a colour, like #ff8800.")
            "range" -> given?.number()?.takeIf { it >= min!! && it <= max!! }?.let { if (it % 1.0 == 0.0) JsonPrimitive(it.toLong()) else JsonPrimitive(it) }
                ?: throw CantDo("$label has to be a number from ${min!!.plain()} to ${max!!.plain()}.")
            "choice" -> given?.takeIf { options.any { o -> o.value == text } } ?: throw CantDo("$label has to be one of ${options.joinToString { it.value }}.")
            "switch" -> given?.takeIf { !it.isString && it.booleanOrNull != null } ?: throw CantDo("$label has to be true or false.")
            "text" -> {
                if (text == null || text.any(Char::isISOControl)) throw CantDo("$label has to be one line of text.")
                if (max != null && text.length > max) throw CantDo("$label can have ${max.plain()} letters at most.")
                given
            }
            "image" -> throw CantDo("$label is a picture: choose one from the phone.")
            else -> error("The knob $id has the type $type, which Manifest.read lets nobody have")
        }
    }
}

/** `#rgb` or `#rrggbb`, as `#rrggbb` in small letters: the only way a page's colour field takes it. Null for anything else. */
internal fun sixDigits(color: String): String? = when {
    !COLOR.matches(color) -> null
    color.length == 4 -> color.drop(1).map { "$it$it" }.joinToString("", "#")
    else -> color
}?.lowercase()

/** A colour of a manifest as Android has it, solid. */
internal fun argb(color: String): Int = (0xff000000L or sixDigits(color)!!.drop(1).toLong(16)).toInt()

private val COLOR = Regex("#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})")

/** It is also the page's host name, so what those can't have can't be in it. */
internal val THEME_ID = Regex("[a-z0-9]+(?:-[a-z0-9]+)*")
internal const val THEME_ID_MAX = 40

/** A theme's id is in its page's address, and the page at this one is the app's settings, with rights no theme has. */
internal const val NOT_A_THEME = "settings"
internal const val THEME_NAME_MAX = 40
private val KNOB_ID = Regex("[a-z][a-z0-9-]*")
private val HOST = Regex("[a-z0-9-]+(?:\\.[a-z0-9-]+)+")
private val UNIT = Regex("%|[a-zA-Z]{0,8}")
private val KNOB_TYPES = listOf("color", "range", "choice", "switch", "text", "image")

private fun JsonPrimitive.number(): Double? = if (isString) null else doubleOrNull?.takeIf { it.isFinite() }
private fun Double.plain(): String = if (this % 1.0 == 0.0) toLong().toString() else toString()

/** The fields of one object of a manifest. What is wrong with them goes in [wrong], for the author to read, starting with [where] it is. */
private class Fields(private val json: JsonObject, private val where: String, private val wrong: MutableList<String>) {
    fun checkManifest() {
        when (val api = (json["api"] as? JsonPrimitive)?.takeIf { !it.isString }?.intOrNull) {
            1 -> Unit
            null -> wrong += "$where needs \"api\": 1."
            else -> wrong += "$where asks for \"api\": $api, and this version of the app only knows 1."
        }
        text("id", needed = true)?.let {
            if (it == NOT_A_THEME) wrong += "$where: \"id\" can't be \"$NOT_A_THEME\", which is the app's own."
            if (!THEME_ID.matches(it) || it.length > THEME_ID_MAX) wrong += "$where: \"id\" can have a-z, 0-9 and single dashes in between, and $THEME_ID_MAX letters. It is \"$it\"."
        }
        text("name", needed = true)?.let { if (it.length > THEME_NAME_MAX) wrong += "$where: \"name\" can have $THEME_NAME_MAX letters at most." }
        texts("say")
        text("about")
        text("author")
        text("background", needed = true)?.let { color("background", it) }
        val swatch = texts("swatch", needed = true)
        swatch?.forEach { color("swatch", it) }
        if (swatch != null && swatch.size !in 2..5) wrong += "$where: \"swatch\" has ${swatch.size} colours. It takes 2 to 5."
        texts("internet")?.forEach {
            if (!HOST.matches(it)) wrong += "$where: \"internet\" takes host names, like \"fonts.example.com\", with no https:// and no path. It has \"$it\"."
        }
        when (val sounds = json["sounds"]) {
            null -> Unit
            is JsonObject -> Fields(sounds, "$where: \"sounds\"", wrong).checkSounds()
            else -> wrong += "$where: \"sounds\" has to be an object: { … }."
        }
        val ids = mutableSetOf<String>()
        list("knobs")?.forEachIndexed { i, knob ->
            if (knob !is JsonObject) wrong += "$where: knob ${i + 1} has to be an object: { … }."
            else {
                val id = (knob["id"] as? JsonPrimitive)?.takeIf { it.isString }?.content
                Fields(knob, "$where: knob ${id?.let { "\"$it\"" } ?: i + 1}", wrong).checkKnob()
                if (id != null && !ids.add(id)) wrong += "$where: two knobs are called \"$id\"."
            }
        }
    }

    private fun checkSounds() {
        for (key in listOf("listening", "heard", "working", "done", "message", "connected")) text(key)?.let { if (!staysInside(it)) wrong += "$where: \"$key\" has to be a file of the theme's, like \"sounds/$key.wav\". It is \"$it\"." }
    }

    private fun checkKnob() {
        text("id", needed = true)?.let { if (!KNOB_ID.matches(it)) wrong += "$where: \"id\" can have a-z, 0-9 and dashes, and starts with a letter." }
        text("label", needed = true)
        text("unit")?.let { if (!UNIT.matches(it)) wrong += "$where: \"unit\" has to be one CSS knows, like \"%\" or \"px\"." }
        number("step")?.let { if (it <= 0) wrong += "$where: \"step\" has to be more than 0." }
        val type = text("type", needed = true) ?: return
        if (type !in KNOB_TYPES) {
            wrong += "$where: \"type\" is \"$type\". There are: ${KNOB_TYPES.joinToString()}."
            return
        }
        val before = wrong.size
        // Read for every type, as Knob has room for them whatever it is.
        val min = number("min", needed = type == "range")
        val max = number("max", needed = type == "range")
        val options = options(needed = type == "choice")
        if (type == "image") {
            if (json["default"].let { it != null && it != JsonNull }) wrong += "$where: a picture has no \"default\", as it is picked from the phone."
            return
        }
        if (type == "range" && min != null && max != null && min >= max) wrong += "$where: \"min\" has to be less than \"max\"."
        val default = json["default"]
        if (default == null) wrong += "$where needs a \"default\"."
        // Only what is right so far can say whether the default is.
        if (default == null || wrong.size > before) return
        try {
            Knob("", type, "\"default\"", min = min, max = max, options = options).accept(default)
        } catch (e: CantDo) {
            wrong += "$where: ${e.message}"
        }
    }

    private fun options(needed: Boolean): List<Knob.Option> {
        val options = list("options", needed) ?: return emptyList()
        if (needed && options.isEmpty()) wrong += "$where: \"options\" is empty."
        val found = options.mapNotNull {
            val fields = Fields(it as? JsonObject ?: JsonObject(emptyMap()), "$where: an option", wrong)
            val value = fields.text("value", needed = true)
            val label = fields.text("label", needed = true)
            if (value == null || label == null) null else Knob.Option(value, label)
        }
        found.groupBy { it.value }.filterValues { it.size > 1 }.keys.forEach { wrong += "$where: two options have the value \"$it\"." }
        return found
    }

    private fun color(key: String, value: String) {
        if (sixDigits(value) == null) wrong += "$where: \"$key\" has \"$value\". Write a colour as #rrggbb."
    }

    private fun text(key: String, needed: Boolean = false): String? {
        val value = json[key]
        when {
            value == null -> if (needed) wrong += "$where needs \"$key\"."
            value !is JsonPrimitive || !value.isString -> wrong += "$where: \"$key\" has to be text, in quotes."
            needed && value.content.isBlank() -> wrong += "$where: \"$key\" is empty."
            else -> return value.content
        }
        return null
    }

    private fun number(key: String, needed: Boolean = false): Double? {
        val value = json[key] ?: return null.also { if (needed) wrong += "$where needs \"$key\"." }
        return (value as? JsonPrimitive)?.number() ?: null.also { wrong += "$where: \"$key\" has to be a number." }
    }

    private fun list(key: String, needed: Boolean = false): JsonArray? {
        val value = json[key] ?: return null.also { if (needed) wrong += "$where needs \"$key\"." }
        return value as? JsonArray ?: null.also { wrong += "$where: \"$key\" has to be a list: [ … ]." }
    }

    private fun texts(key: String, needed: Boolean = false): List<String>? = list(key, needed)?.mapNotNull {
        (it as? JsonPrimitive)?.takeIf { one -> one.isString }?.content ?: null.also { wrong += "$where: \"$key\" takes only text, in quotes." }
    }
}
