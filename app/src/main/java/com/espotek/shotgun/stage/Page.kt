package com.espotek.shotgun.stage

import android.annotation.SuppressLint
import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import com.espotek.shotgun.BuildConfig
import com.espotek.shotgun.app
import com.espotek.shotgun.live.State
import com.espotek.shotgun.themes.Theme
import com.espotek.shotgun.themes.argb

/** One theme's page, in a WebView of its own, from its first request to [close]. Main thread only. */
@SuppressLint("RequiresFeature") // Every WebView there is for Android 14 takes messages.
internal class Page(context: Context, val theme: Theme, private val owner: Owner) {
    interface Owner {
        /** It has just started to listen. */
        fun greeted(page: Page)

        /** It has drawn itself. */
        fun ready(page: Page)

        /** All its files have come. It can be [ready] before or after that, or never. */
        fun loaded(page: Page)
        fun asks(page: Page, what: Bridge.FromPage.Do)

        /** There is no page to show: its index.html didn't come. */
        fun failed(page: Page, why: String)

        /** What draws it has died: by a crash, for want of memory, or ended because it hung. It can only be closed. */
        fun died(page: Page)
    }

    private val live = context.app.live

    /** The question that is open now. */
    private val prompt: String? get() = live.state.value.voice.prompt
    private val touch = Touch()
    val view: WebView = object : WebView(context) {
        /** The car's taps come this way too: see car/CarDisplay.kt. */
        override fun dispatchTouchEvent(event: MotionEvent): Boolean {
            val isNew = event.actionMasked == MotionEvent.ACTION_DOWN || event.actionMasked == MotionEvent.ACTION_POINTER_DOWN
            touch.felt(isNew, prompt, SystemClock.elapsedRealtime())
            return super.dispatchTouchEvent(event)
        }
    }
    private val server = ThemeServer(context.app, theme)
    private val made = SystemClock.elapsedRealtime()

    /** How long it has lived, in ms. */
    val age get() = SystemClock.elapsedRealtime() - made
    var isLoaded = false
        private set

    /** It didn't answer any more, and was ended for that. */
    var hung = false
        private set
    private var closed = false

    /** The way back to the page, once it has said hello. */
    private var line: JavaScriptReplyProxy? = null
    private var told: State? = null

    /** What it is told about its own theme. While it makes way for another, the state is already about that one. */
    private var self = context.app.themes.inUse(theme)

    init {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        // Before anything is drawn, or it is white.
        view.setBackgroundColor(argb(theme.manifest.background))
        view.isVerticalScrollBarEnabled = false
        view.isHorizontalScrollBarEnabled = false
        view.overScrollMode = View.OVER_SCROLL_NEVER
        // No selecting of words with a long press.
        view.isHapticFeedbackEnabled = false
        view.setOnLongClickListener { true }
        configure()
        view.webViewClient = Client()
        view.webViewRenderProcessClient = Hang {
            Log.w(TAG, "${theme.id} hangs")
            hung = true
        }
        WebViewCompat.addWebMessageListener(view, Bridge.NAME, setOf(home(theme.id)), ::hear)
        view.loadUrl("${home(theme.id)}/")
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configure() = view.settings.run {
        javaScriptEnabled = true
        domStorageEnabled = true
        mediaPlaybackRequiresUserGesture = false
        allowFileAccess = false
        allowContentAccess = false
        setSupportZoom(false)
        useWideViewPort = true
        // A theme has its own setting for that, and is laid out for the size it asks for.
        textZoom = 100
        // It asks Google about addresses, and none of these are for anyone else to know.
        safeBrowsingEnabled = false
    }

    /** Tells the page [state], unless that is what it knows. */
    fun show(state: State) {
        if (state.theme.id == theme.id) self = state.theme
        val line = line ?: return
        val news = state.copy(theme = self)
        if (news == told) return
        told = news
        line.postMessage(Bridge.state(news))
    }

    fun level(level: Float) = say(Bridge.level(level))
    fun leaving(ms: Long) = say(Bridge.leaving(ms))
    fun reply(id: Long, error: String?) = say(Bridge.reply(id, error))

    private fun say(message: String) {
        line?.postMessage(message)
    }

    /** Whether what it asks for may be done: see [Touch]. */
    fun mayDo(what: Bridge.FromPage.Do) = touch.allows(what.name, prompt, SystemClock.elapsedRealtime())

    fun close() {
        if (closed) return
        closed = true
        line = null
        view.animate().cancel()
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()
    }

    private fun hear(@Suppress("UNUSED_PARAMETER") view: WebView, message: WebMessageCompat, @Suppress("UNUSED_PARAMETER") from: Uri, isPage: Boolean, back: JavaScriptReplyProxy) {
        // Only the page itself, not one it has in a frame.
        if (!isPage) return
        val text = if (message.type == WebMessageCompat.TYPE_STRING) message.data else null
        val said = text?.let(Bridge::parseOrNull)
        if (said == null) {
            Log.w(TAG, "${theme.id} sent something that means nothing: ${text?.take(200)}")
            return
        }
        // Afterwards, not from inside the WebView's own call: what is asked for can be the end of this very page.
        main.post {
            if (closed) return@post
            when (said) {
                Bridge.FromPage.Hello -> {
                    line = back
                    told = null
                    owner.greeted(this)
                }
                Bridge.FromPage.Ready -> owner.ready(this)
                is Bridge.FromPage.Do -> owner.asks(this, said)
            }
        }
    }

    private inner class Client : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = server.answerOrNull(request)

        /** The page stays where it is; what it shows in a frame is up to the manifest. */
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
            request.isForMainFrame && !request.url.toString().startsWith("${home(theme.id)}/")

        override fun onPageFinished(view: WebView, url: String) {
            if (closed) return
            isLoaded = true
            owner.loaded(this@Page)
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) = notCome(request, "${error.description}")
        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) = notCome(request, "${response.statusCode}")

        private fun notCome(request: WebResourceRequest, why: String) {
            if (closed) return
            if (request.isForMainFrame) owner.failed(this@Page, why) else Log.w(TAG, "${theme.id} can't have ${request.url}: $why")
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            Log.w(TAG, "${theme.id} died ${if (detail.didCrash()) "in a crash" else "for want of memory"}")
            if (!closed) owner.died(this@Page)
            // The app itself goes on.
            return true
        }
    }

    private companion object {
        const val TAG = "Page"
        val main = Handler(Looper.getMainLooper())
    }
}
