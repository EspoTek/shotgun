package com.espotek.shotgun.stage

import com.espotek.shotgun.themes.Manifest
import org.junit.Assert.assertEquals
import org.junit.Test

class ThemeServerTest {
    private val theme = Manifest(1, "tui", "Terminal", background = "#000", swatch = listOf("#000", "#fff"), internet = listOf("fonts.gstatic.com"))
    private fun route(address: String, wholePage: Boolean = false) = route(address, wholePage, theme)
    private fun own(path: String) = route("https://tui.shotgun.invalid$path")

    @Test
    fun `its own files`() {
        assertEquals(Route.File("index.html"), route("https://tui.shotgun.invalid/", wholePage = true))
        assertEquals(Route.File("theme.json"), own("/theme.json"))
        assertEquals(Route.File("css/a b.css"), own("/css/a%20b.css?v=2#x"))
        assertEquals(Route.File("more/index.html"), own("/more/"))
        assertEquals(Route.File("_mine/a.png"), own("/_mine/a.png"))
    }

    @Test
    fun `what the app answers`() {
        assertEquals(Route.Sdk("shotgun.js"), own("/_sdk/shotgun.js"))
        assertEquals(Route.AppIcon("org.schabi.newpipe.debug"), own("/_app/org.schabi.newpipe.debug.png"))
        assertEquals(Route.Cover(12), own("/_art/12.png"))
        assertEquals(Route.Missing, own("/_art/sultans.svg"))
        assertEquals(Route.Picture("photo"), own("/_knob/photo?1798272000000"))
    }

    @Test
    fun `nothing outside the folder`() {
        // The first two are what they lead to before anyone looks at them; the rest hide it.
        assertEquals(Route.File("settings/index.html"), own("/../../settings/index.html"))
        assertEquals(Route.File("settings/index.html"), own("/%2e%2e/settings/index.html"))
        for (path in listOf("/..%2f..%2fsettings/index.html", "/a%2f..%2f..%2fb", "/..%5c..%5cb", "/a//b", "/_sdk/..%2fthemes%2ftui%2findex.html", "/a%00.png")) assertEquals(path, Route.Missing, own(path))
    }

    @Test
    fun `other places only when the manifest lists them, and only over https`() {
        assertEquals(Route.Elsewhere, route("https://fonts.gstatic.com/s/inter.woff2"))
        for (address in listOf(
            "http://fonts.gstatic.com/a", "https://fonts.gstatic.com:8443/a", "https://evil.com/", "https://fonts.gstatic.com.evil.com/", "https://everyday.shotgun.invalid/theme.json",
            "http://tui.shotgun.invalid/", "https://tui.shotgun.invalid:444/", "https://tui.shotgun.invalid@evil.com/", "http://100.64.0.1:8765/", "file:///etc/passwd", "content://sms", "nonsense",
        )) assertEquals(address, Route.Forbidden, route(address))
    }

    @Test
    fun `the page is never another place`() {
        assertEquals(Route.Forbidden, route("https://fonts.gstatic.com/", wholePage = true))
        assertEquals(Route.Forbidden, route("data:text/html,hello", wholePage = true))
        assertEquals(Route.Elsewhere, route("data:image/png;base64,AAAA"))
        assertEquals(Route.Elsewhere, route("blob:https://tui.shotgun.invalid/1234"))
    }

    @Test
    fun `the policy says the same`() {
        assertEquals(
            "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https://fonts.gstatic.com; object-src 'none'; base-uri 'self'; form-action 'none'",
            policy(theme),
        )
    }

    @Test
    fun `kinds of files`() {
        assertEquals("text/javascript", kind("js/a.min.JS"))
        assertEquals("font/woff2", kind("fonts/young-serif.woff2"))
        assertEquals("application/octet-stream", kind("fonts.d/README"))
    }
}
