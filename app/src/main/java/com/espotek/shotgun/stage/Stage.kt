package com.espotek.shotgun.stage

import android.annotation.SuppressLint
import android.content.Context
import android.widget.FrameLayout
import com.espotek.shotgun.CantDo
import com.espotek.shotgun.app
import com.espotek.shotgun.live.Nav
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.State
import com.espotek.shotgun.live.Surface
import com.espotek.shotgun.themes.Theme
import com.espotek.shotgun.themes.argb
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Shows the theme in use, with [com.espotek.shotgun.live.Live]'s state in it, and passes on what is tapped.
 * Changes theme with the state by itself, crossing from one to the other once the new one has drawn.
 *
 * Main thread only. Whoever makes one says when it can be seen ([shown]) and when it is done with ([close]).
 */
@SuppressLint("ViewConstructor") // Never made from a layout file.
class Stage(context: Context, private val surface: Surface, private val host: Host) : FrameLayout(context) {
    private val app = context.app
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    /** The one that is seen. */
    private var page: Page? = null

    /** The one that takes its place, under it until it has drawn. */
    private var next: Page? = null

    /** On top of the others, fading. More than one when themes are changed quickly. */
    private val leaving = mutableListOf<Page>()
    private val suspicion = Suspicion()
    private var isSeen = false
        set(value) {
            if (value != field) app.live.watching.update { it + if (value) 1 else -1 }
            field = value
        }
    private val nightNow = MutableStateFlow(true)
    private val mapNow = MutableStateFlow<Nav?>(null)
    private val besideNow = MutableStateFlow(false)

    /** How long one theme takes to give way to the next. In the car it is hardly seen: nothing moves there. */
    private val crossing = if (surface == Surface.CAR) 120L else 350L

    /** The dark mode of where it is shown. */
    var night: Boolean
        get() = nightNow.value
        set(value) {
            nightNow.value = value
        }

    /** A map that is open behind this. Shown as the directions when the map app says nothing of them itself, so that there is a way back to it. */
    var map: Nav?
        get() = mapNow.value
        set(value) {
            mapNow.value = value
        }

    /** The map is right next to this and shows the way itself, so the page is told of no directions and has the room for the rest. */
    var isBesideMap: Boolean
        get() = besideNow.value
        set(value) {
            besideNow.value = value
        }

    private val owner = object : Page.Owner {
        override fun greeted(page: Page) = page.show(state())

        override fun ready(page: Page) {
            if (page === next) cross(page)
        }

        override fun loaded(page: Page) {
            if (!isSeen && page === next) cross(page)
        }

        override fun asks(page: Page, what: Bridge.FromPage.Do) {
            // It lies on top until it has faded, but whoever taps by then means the one that comes up.
            if (page in leaving) return
            val error = try {
                if (page.mayDo(what)) app.actions.perform(what.name, what.arg, host)
                null
            } catch (e: CantDo) {
                e.message
            }
            page.reply(what.id, error)
        }

        override fun failed(page: Page, why: String) {
            if (page === next) {
                next = null
                page.close()
            }
            // This changes the theme back, and that comes round to [change].
            app.themes.didntLoad(page.theme, why)
        }

        /** All the pages share one renderer, so this comes for each of them. */
        override fun died(page: Page) {
            page.close()
            if (leaving.remove(page)) return
            if (page === next) next = null
            if (page === this@Stage.page) {
                this@Stage.page = next
                next = null
            }
            // Not while nobody looks: it was most likely closed to make room, and is made again in [shown].
            if (!isSeen) return
            val isYoung = page.age < SHORT_LIFE_MS
            val isToBlame = page.theme == app.themes.current.value && suspicion.falls(page.theme, isYoung || page.hung)
            if (this@Stage.page != null && !isToBlame) return
            scope.launch(Dispatchers.Main) {
                // This changes the theme back, and that comes round to [change].
                if (isToBlame) app.themes.didntLoad(page.theme, if (page.hung) "it hangs" else "it keeps dying")
                if (this@Stage.page != null) return@launch
                // One that dies as soon as it starts would otherwise keep the phone busy with nothing else.
                delay(if (isYoung) SHORT_LIFE_PAUSE_MS else 0)
                if (isSeen) comeBack()
            }
        }
    }

    init {
        scope.launch { app.themes.current.collect(::change) }
        scope.launch {
            merge(app.live.state, nightNow, mapNow, besideNow).conflate().collect {
                val state = state()
                pages().forEach { it.show(state) }
                delay(FRAME_MS)
            }
        }
        scope.launch {
            app.live.level.conflate().collect { level ->
                if (!isSeen || app.live.state.value.voice.phase != Phase.LISTENING) return@collect
                pages().forEach { it.level(level) }
                delay(LEVEL_MS)
            }
        }
    }

    private fun state(): State = app.live.state.value.let { it.copy(surface = surface, night = night, nav = if (isBesideMap) null else it.nav ?: map, message = it.message.takeIf { surface == Surface.CAR }) }
    private fun pages() = listOfNotNull(page, next) + leaving

    /** It is on a screen, or not: a page nobody sees stops moving. It is still told what goes on, to be right at once when it is seen again. */
    fun shown(on: Boolean) {
        if (on == isSeen) return
        isSeen = on
        if (on) {
            pages().forEach { it.view.onResume() }
            comeBack()
            return
        }
        pages().forEach { it.view.onPause() }
        leaving.toList().forEach(::gone)
        // It doesn't draw while nobody looks, so it won't say that it has.
        next?.let { if (it.isLoaded) cross(it) }
    }

    /** For good. */
    fun close() {
        scope.cancel()
        isSeen = false
        pages().forEach { it.close() }
        page = null
        next = null
        leaving.clear()
    }

    /** Makes the page again, if it died. */
    private fun comeBack() {
        if (page == null) change(app.themes.current.value)
    }

    // --- from one theme to the next

    private fun change(theme: Theme) {
        if (next?.theme == theme) return
        // Changed again before that one was seen.
        next?.close()
        next = null
        if (page?.theme == theme) return
        val new = Page(context, theme, owner)
        if (!isSeen) new.view.onPause()
        if (page == null) {
            page = new
            setBackgroundColor(argb(theme.manifest.background))
            addView(new.view, 0)
            return
        }
        next = new
        // Under the one that is seen, not hidden: a page that isn't drawn never gets to say that it is ready.
        addView(new.view, 0)
        scope.launch {
            delay(LATE_MS)
            if (next === new) cross(new)
        }
    }

    /** From the page that is seen to [new], which lies under it. */
    private fun cross(new: Page) {
        val old = page!!
        page = new
        next = null
        if (!isSeen) {
            old.close()
            return
        }
        leaving += old
        old.leaving(crossing)
        old.view.animate().alpha(0f).setDuration(crossing).withEndAction { gone(old) }
    }

    private fun gone(old: Page) {
        leaving -= old
        old.close()
    }

    private companion object {
        const val FRAME_MS = 16L
        const val LEVEL_MS = 50L

        /** A page that hasn't said it is ready by then is shown as it is. */
        const val LATE_MS = 3_000L
        const val SHORT_LIFE_MS = 10_000L
        const val SHORT_LIFE_PAUSE_MS = 5_000L
    }
}
