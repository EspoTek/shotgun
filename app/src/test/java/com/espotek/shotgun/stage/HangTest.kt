package com.espotek.shotgun.stage

import android.content.ContextWrapper
import android.webkit.WebView
import android.webkit.WebViewRenderProcess
import org.junit.Assert.assertEquals
import org.junit.Test

class HangTest {
    private val happened = ArrayList<String>()
    private val hang = Hang { happened += "ending" }
    private val view = WebView(ContextWrapper(null))
    private val renderer = object : WebViewRenderProcess() {
        override fun terminate() = happened.add("ended")
    }

    @Test
    fun `it is ended the second time, once whoever shows it knows`() {
        hang.onRenderProcessUnresponsive(view, renderer)
        assertEquals(emptyList<String>(), happened)
        hang.onRenderProcessUnresponsive(view, renderer)
        assertEquals(listOf("ending", "ended"), happened)
    }

    @Test
    fun `a page that is only slow gets both times again`() {
        repeat(3) {
            hang.onRenderProcessUnresponsive(view, renderer)
            hang.onRenderProcessResponsive(view, renderer)
        }
        assertEquals(emptyList<String>(), happened)
    }
}
