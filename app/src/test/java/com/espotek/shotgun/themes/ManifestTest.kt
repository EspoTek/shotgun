package com.espotek.shotgun.themes

import com.espotek.shotgun.CantDo
import kotlinx.serialization.ExperimentalSerializationApi
import kotlinx.serialization.descriptors.elementNames
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ManifestTest {
    /** The example in docs/THEMES.md, with all its knobs. */
    private val full = """{
        "api": 1, "id": "my-theme", "name": "My Theme", "say": ["mine", "the good one"], "about": "One line about it.", "author": "You",
        "background": "#101418", "swatch": ["#101418", "#ff8800", "#ffffff"], "internet": ["fonts.gstatic.com"],
        "sounds": { "listening": "sounds/talk.wav", "done": "sounds/bling.ogg" },
        "knobs": [
          { "id": "accent", "type": "color",  "label": "Accent", "default": "#ff8800" },
          { "id": "size",   "type": "range",  "label": "Text size", "default": 100, "min": 80, "max": 140, "step": 5, "unit": "%" },
          { "id": "font",   "type": "choice", "label": "Font", "default": "round", "options": [ {"value": "round", "label": "Round"}, {"value": "serif", "label": "Serif"} ] },
          { "id": "clock",  "type": "switch", "label": "Show the clock", "default": true },
          { "id": "motto",  "type": "text",   "label": "Motto", "default": "Drive safe", "max": 40 },
          { "id": "photo",  "type": "image",  "label": "Background photo" }
        ] }"""

    private fun wrong(text: String): List<String> = assertThrows(CantDo::class.java) { Manifest.read(text) }.message.lines()
    private fun with(knob: String) = """{ "api": 1, "id": "a", "name": "A", "background": "#000", "swatch": ["#000", "#fff"], "knobs": [$knob] }"""

    @Test
    fun `the example in the guide is right`() {
        val manifest = Manifest.read(full)
        assertEquals("my-theme", manifest.id)
        assertEquals(listOf("color", "range", "choice", "switch", "text", "image"), manifest.knobs.map { it.type })
        assertEquals(140.0, manifest.knobs[1].max!!, 0.0)
        assertEquals(Sounds(listening = "sounds/talk.wav", heard = null, done = "sounds/bling.ogg"), manifest.sounds)
    }

    @Test
    fun `a sound is a file of the theme's`() {
        fun withSounds(sounds: String) = with("").dropLast(1) + ", \"sounds\": $sounds }"
        assertEquals(Sounds(), Manifest.read(with("")).sounds)
        assertEquals(listOf("theme.json: \"sounds\" has to be an object: { … }."), wrong(withSounds("[]")))
        assertEquals(listOf("theme.json: \"sounds\": \"done\" has to be text, in quotes."), wrong(withSounds("{ \"done\": 1 }")))
        for (path in listOf("../other/a.wav", "/a.wav", "")) assertTrue(path, wrong(withSounds("{ \"heard\": \"$path\" }")).single().contains("has to be a file of the theme's"))
    }

    @Test
    fun `every theme that comes with the app is right`() {
        val folders = File("src/main/assets/themes").listFiles()!!
        assertTrue(folders.isNotEmpty())
        for (folder in folders) {
            assertEquals(folder.name, Manifest.read(File(folder, "theme.json").readText()).id)
            assertTrue("${folder.name} has no index.html", File(folder, "index.html").exists())
            for (sound in Manifest.read(File(folder, "theme.json").readText()).sounds.files) assertTrue("${folder.name} has no $sound", File(folder, sound).isFile)
        }
    }

    @Test
    fun `the settings page's own address can't be a theme's`() {
        assertEquals(listOf("theme.json: \"id\" can't be \"settings\", which is the app's own."), wrong(with("").replace("\"id\": \"a\"", "\"id\": \"settings\"")))
    }

    @Test
    fun `no two are called the same, or neither could be asked for`() {
        val mine = Manifest.read(full)
        assertTrue(mine.hasNameOf(mine.copy(id = "other", name = "my theme")))
        assertFalse(mine.hasNameOf(mine.copy(id = "other", name = "My Other Theme")))
        // A newer version of the same one.
        assertFalse(mine.hasNameOf(mine.copy(about = "Better now.")))
    }

    @Test
    fun `a mark that Windows puts first does no harm`() {
        assertEquals("my-theme", Manifest.read("\uFEFF$full").id)
    }

    @Test
    fun `what isn't JSON is told as such`() {
        assertTrue(wrong("""{ "api": 1, }""").first().startsWith("theme.json isn't JSON."))
        assertEquals(listOf("theme.json has to be one object: { … }."), wrong("[]"))
    }

    @Test
    fun `all that is missing is told at once`() {
        assertEquals(
            listOf("theme.json needs \"api\": 1.", "theme.json needs \"id\".", "theme.json needs \"name\".", "theme.json needs \"background\".", "theme.json needs \"swatch\"."),
            wrong("{}"),
        )
    }

    @Test
    fun `a later api is told apart from none`() {
        assertEquals(listOf("theme.json asks for \"api\": 2, and this version of the app only knows 1."), wrong(full.replace("\"api\": 1", "\"api\": 2")))
    }

    @Test
    fun `an id has to do as a host name`() {
        for (id in listOf("My-Theme", "-a", "a-", "a_b", "a.b", "../a", "xn--a", "a b", "a".repeat(41))) assertTrue(id, wrong(full.replace("my-theme", id)).single().contains("\"id\" can have"))
        for (id in listOf("a", "80s", "my-second-theme")) assertEquals(id, Manifest.read(full.replace("my-theme", id)).id)
    }

    @Test
    fun `internet takes hosts and nothing around them`() {
        for (host in listOf("https://fonts.gstatic.com", "fonts.gstatic.com/css", "*.gstatic.com", "gstatic", "a.com; script-src *")) {
            assertTrue(host, wrong(full.replace("fonts.gstatic.com", host)).single().contains("takes host names"))
        }
    }

    @Test
    fun `colours are written with a hash`() {
        assertEquals(listOf("theme.json: \"background\" has \"black\". Write a colour as #rrggbb."), wrong(full.replaceFirst("\"#101418\"", "\"black\"")))
        assertEquals(0xff112233.toInt(), argb("#123"))
        assertEquals(0xff28fe14.toInt(), argb("#28FE14"))
    }

    @Test
    fun `a knob says which one it is and what is wrong`() {
        assertEquals(
            listOf("theme.json: knob \"size\" needs \"min\".", "theme.json: knob \"size\" needs \"max\"."),
            wrong(with("""{ "id": "size", "type": "range", "label": "Size", "default": 3 }""")),
        )
        assertEquals(
            listOf("theme.json: knob \"size\": \"default\" has to be a number from 5 to 10."),
            wrong(with("""{ "id": "size", "type": "range", "label": "Size", "default": 3, "min": 5, "max": 10 }""")),
        )
        assertEquals(
            listOf("theme.json: knob \"font\": \"default\" has to be one of round."),
            wrong(with("""{ "id": "font", "type": "choice", "label": "Font", "default": "serif", "options": [ { "value": "round", "label": "Round" } ] }""")),
        )
        assertEquals(
            listOf("theme.json: knob \"photo\": a picture has no \"default\", as it is picked from the phone."),
            wrong(with("""{ "id": "photo", "type": "image", "label": "Photo", "default": "a.png" }""")),
        )
        assertEquals(
            listOf("theme.json: knob \"a\": \"type\" is \"slider\". There are: color, range, choice, switch, text, image."),
            wrong(with("""{ "id": "a", "type": "slider", "label": "A" }""")),
        )
        assertEquals(
            listOf("theme.json: knob 1 needs \"id\".", "theme.json: knob 1 needs \"label\"."),
            wrong(with("""{ "type": "switch", "default": false }""")),
        )
        val one = """{ "id": "a", "type": "switch", "label": "A", "default": false }"""
        assertEquals(listOf("theme.json: two knobs are called \"a\"."), wrong(with("$one, $one")))
    }

    @Test
    fun `what a knob of another type would have is looked at too`() {
        assertEquals(
            List(2) { "theme.json: knob \"clock\": an option needs \"value\"." to "theme.json: knob \"clock\": an option needs \"label\"." }.flatMap { it.toList() },
            wrong(with("""{ "id": "clock", "type": "switch", "label": "Clock", "default": true, "options": ["on", "off"] }""")),
        )
        assertEquals(
            listOf("theme.json: knob \"photo\": \"min\" has to be a number."),
            wrong(with("""{ "id": "photo", "type": "image", "label": "Photo", "min": "small" }""")),
        )
        assertEquals("clock", Manifest.read(with("""{ "id": "clock", "type": "switch", "label": "Clock", "default": true, "min": 0, "options": [] }""")).knobs.single().id)
    }

    /** Anything else that is thrown ends the app. The keys come from the classes, so one that is added later is tried as well. */
    @Test
    @OptIn(ExperimentalSerializationApi::class)
    fun `whatever is in a key, it is read or explained`() {
        val odd = listOf("null", "1", "-1.5", "1e999", "true", "\"\"", "\"x\"", "\"5\"", "[]", "[1]", "[null]", "[\"a\"]", "[[]]", "[{}]", """[{"value": 1, "label": "a"}]""", """[{"value": "a"}]""", "{}", """{"a": 1}""")
        fun attempt(json: JsonObject) = try {
            Manifest.read(json.toString())
        } catch (_: CantDo) {
            null
        }
        val whole = Json.parseToJsonElement(full).jsonObject
        for (key in Manifest.serializer().descriptor.elementNames) for (value in odd) attempt(JsonObject(whole + (key to Json.parseToJsonElement(value))))
        for (knob in whole.getValue("knobs").jsonArray) for (key in Knob.serializer().descriptor.elementNames) for (value in odd) {
            attempt(JsonObject(whole + ("knobs" to JsonArray(listOf(JsonObject(knob.jsonObject + (key to Json.parseToJsonElement(value))))))))
        }
    }

    @Test
    fun `nested without end is explained as well`() {
        assertEquals(listOf("theme.json is nested too deeply."), wrong("[".repeat(256 * 1024)))
    }

    @Test
    fun `a knob takes what is of its type and in its range`() {
        val (accent, size, font, clock, motto) = Manifest.read(full).knobs
        val photo = Manifest.read(full).knobs.last()
        fun value(json: String) = Json.parseToJsonElement(json)
        assertEquals(JsonPrimitive("#aabbcc"), accent.accept(value("\"#ABC\"")))
        assertEquals("100", size.accept(value("1e2")).toString())
        assertEquals("82.5", size.accept(value("82.5")).toString())
        assertEquals(JsonPrimitive("serif"), font.accept(value("\"serif\"")))
        assertEquals(JsonPrimitive(false), clock.accept(value("false")))
        assertEquals(JsonPrimitive(""), motto.accept(value("\"\"")))
        val refused = mapOf(
            accent to listOf("\"red\"", "\"#12345\"", "\"#12345678\"", "1", "null", "{}"),
            size to listOf("79", "141", "\"100\"", "true", "null", "[]"),
            font to listOf("\"comic\"", "1", "null"),
            clock to listOf("\"true\"", "1", "null"),
            motto to listOf("\"${"a".repeat(41)}\"", "\"two\\nlines\"", "3", "null"),
            photo to listOf("\"/_knob/photo\"", "null"),
        )
        for ((knob, values) in refused) for (it in values) assertThrows("${knob.id} $it", CantDo::class.java) { knob.accept(value(it)) }
        assertEquals("Text size has to be a number from 80 to 140.", assertThrows(CantDo::class.java) { size.accept(JsonNull) }.message)
    }
}
