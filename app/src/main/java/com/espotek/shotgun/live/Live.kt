package com.espotek.shotgun.live

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.json.Json

/**
 * What is going on, for whoever shows it. Each part of [state] has one writer: the voice/ package writes
 * [State.voice] and [State.recent], live/Sources.kt writes media, nav, alarm, phone and warnings, live/Messages.kt writes message, themes/ writes
 * theme and themes, and phone/ writes shortcuts. Any thread.
 */
class Live {
    private val now = MutableStateFlow(State())
    val state = now.asStateFlow()

    /** How loud the driver is, 0 to 1, about 20 times a second while the microphone is open. */
    val level = MutableSharedFlow<Float>(extraBufferCapacity = 8)

    /** How many pages are on a screen. Each [com.espotek.shotgun.stage.Stage] counts itself. */
    val watching = MutableStateFlow(0)

    fun change(to: (State) -> State) = now.update(to)

    companion object {
        /** Nulls and defaults are written out: a page reads every field without asking whether it is there. */
        val json = Json { encodeDefaults = true; explicitNulls = true }
    }
}
