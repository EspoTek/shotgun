package com.espotek.shotgun.live

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/**
 * All there is to show, as a theme's page gets it: docs/THEMES.md describes every field. The app has one of
 * these (see [Live]); each [com.espotek.shotgun.stage.Stage] fills in [surface] and [night] for its own page.
 */
@Serializable
data class State(
    val surface: Surface = Surface.PHONE,
    val night: Boolean = true,
    val voice: Voice = Voice(),
    val media: Media? = null,
    val nav: Nav? = null,
    val alarm: Alarm? = null,
    val message: Message? = null,
    val phone: Phone = Phone(),
    val warnings: List<String> = emptyList(),
    val theme: ThemeInUse = ThemeInUse(),
    val themes: List<ThemeCard> = emptyList(),
    val shortcuts: List<Shortcut> = emptyList(),
    val recent: List<Did> = emptyList(),
)

@Serializable
enum class Surface { @SerialName("car") CAR, @SerialName("phone") PHONE }

@Serializable
enum class Phase {
    @SerialName("idle") IDLE,
    @SerialName("listening") LISTENING,
    @SerialName("working") WORKING,
    @SerialName("speaking") SPEAKING,
    @SerialName("done") DONE,
    @SerialName("failed") FAILED,
}

@Serializable
data class Voice(
    val phase: Phase = Phase.IDLE,
    val heard: String = "",
    val prompt: String? = null,
    val text: String = "",
    val options: List<String> = emptyList(),
    val command: Asked? = null,
)

@Serializable
enum class Kind {
    @SerialName("music") MUSIC,
    @SerialName("bible") BIBLE,
    @SerialName("message") MESSAGE,
    @SerialName("call") CALL,
    @SerialName("navigate") NAVIGATE,
    @SerialName("thread") THREAD,
    @SerialName("note") NOTE,
    @SerialName("alarm") ALARM,
    @SerialName("gemini") GEMINI,
    @SerialName("theme") THEME,
}

@Serializable
data class Asked(val kind: Kind, val label: String, val app: String? = null, val appIcon: String? = null, val subject: String = "")

@Serializable
data class Media(
    val app: String,
    val appIcon: String?,
    val title: String,
    val artist: String,
    val art: String?,
    val playing: Boolean,
    val position: Long,
    val duration: Long?,
    val at: Long,
)

@Serializable
data class Nav(val app: String, val appIcon: String?, val title: String, val text: String)

@Serializable
data class Alarm(val label: String)

/** One that has just come in, for as long as it is up. In the car only: the phone shows its own. */
@Serializable
data class Message(val app: String?, val appIcon: String?, val from: String, val text: String)

@Serializable
data class Phone(val battery: Int = 100, val charging: Boolean = false, val clock24: Boolean = false)

@Serializable
data class ThemeInUse(val id: String = "", val name: String = "", val knobs: kotlinx.serialization.json.JsonObject = kotlinx.serialization.json.JsonObject(emptyMap()))

@Serializable
data class ThemeCard(val id: String, val name: String, val about: String, val swatch: List<String>)

/** One of the owner's buttons. A tap does [say] as though it had been said. */
@Serializable
data class Shortcut(val id: String, val icon: String, val label: String, val say: String)

/** Something that was asked for, and how it went. */
@Serializable
data class Did(val kind: Kind, val label: String, val subject: String, val text: String, val ok: Boolean, val at: Long)
