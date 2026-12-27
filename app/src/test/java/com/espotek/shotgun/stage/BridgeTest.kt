package com.espotek.shotgun.stage

import com.espotek.shotgun.live.State
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BridgeTest {
    /** As assets/sdk/shotgun.js sends them. */
    @Test
    fun `what a page says`() {
        assertEquals(Bridge.FromPage.Hello, Bridge.parseOrNull("""{"hello":1}"""))
        assertEquals(Bridge.FromPage.Ready, Bridge.parseOrNull("""{"ready":true}"""))
        assertEquals(Bridge.FromPage.Do(7, "say", JsonPrimitive("play")), Bridge.parseOrNull("""{"id":7,"do":"say","arg":"play"}"""))
        assertEquals(Bridge.FromPage.Do(8, "listen", null), Bridge.parseOrNull("""{"id":8,"do":"listen","arg":null}"""))
        assertEquals(Bridge.FromPage.Do(9, "listen", null), Bridge.parseOrNull("""{"id":9,"do":"listen"}"""))
    }

    @Test
    fun `what means nothing`() {
        for (text in listOf("", "hello", "[1]", "{}", """{"do":"listen"}""", """{"id":"x","do":"listen"}""", """{"id":1,"do":{}}""")) assertNull(text, Bridge.parseOrNull(text))
    }

    /** Read by recursion, that many took the app down. The stack is as large as the one of Android's main thread, where this runs. */
    @Test
    fun `nor does a million brackets`() {
        var thrown: Throwable? = null
        val main = Thread(null, { assertNull(Bridge.parseOrNull("[".repeat(1_000_000))) }, "main", 8L shl 20)
        main.setUncaughtExceptionHandler { _, e -> thrown = e }
        main.start()
        main.join()
        assertNull(thrown)
    }

    @Test
    fun `what a page is told`() {
        assertEquals("""{"reply":7,"error":null}""", Bridge.reply(7, null))
        assertEquals("""{"reply":7,"error":"There is no \"x\" to do."}""", Bridge.reply(7, "There is no \"x\" to do."))
        assertEquals("""{"level":0.42}""", Bridge.level(0.42f))
        assertEquals("""{"leaving":350}""", Bridge.leaving(350))
        // A page reads each field without asking whether it is there.
        val state = Json.parseToJsonElement(Bridge.state(State())).jsonObject.getValue("state").jsonObject
        assertEquals(
            setOf("surface", "night", "voice", "media", "nav", "alarm", "message", "phone", "warnings", "theme", "themes", "shortcuts", "recent"),
            state.keys,
        )
        assertEquals(JsonNull, state["media"])
        assertEquals(JsonPrimitive("idle"), state.getValue("voice").jsonObject["phase"])
    }
}
