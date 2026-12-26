package com.espotek.shotgun.stage

import android.webkit.WebView
import android.webkit.WebViewRenderProcess
import android.webkit.WebViewRenderProcessClient

/**
 * Ends what draws the pages when it hangs, as with a script that never stops: all WebViews of the app share it, so none of
 * them would ever move again. After that it is as if it had crashed. [ending] comes just before.
 *
 * Android says that it hangs when a touch has had no answer for five seconds, and again every five seconds. A page that is
 * only slow has until the second time.
 */
internal class Hang(private val ending: () -> Unit) : WebViewRenderProcessClient() {
    private var isWarned = false

    override fun onRenderProcessUnresponsive(view: WebView, renderer: WebViewRenderProcess?) {
        // None: Android draws the pages inside the app itself, where nothing can end them.
        if (isWarned && renderer != null) {
            ending()
            renderer.terminate()
        }
        isWarned = true
    }

    override fun onRenderProcessResponsive(view: WebView, renderer: WebViewRenderProcess?) {
        isWarned = false
    }
}
