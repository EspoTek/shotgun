package com.espotek.shotgun.car

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import com.espotek.shotgun.R
import com.espotek.shotgun.live.Phase
import com.espotek.shotgun.live.Voice

/** The conversation in words, along the bottom of the map, so that the map stays. */
@SuppressLint("ViewConstructor") // Never made from a layout file.
internal class VoiceBar(context: Context, private val onDone: () -> Unit, private val onAnswer: (String) -> Unit) : LinearLayout(context) {
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
    private val title = text(16f, 0xFFB8B8B8.toInt(), 1)
    private val words = text(24f, Color.WHITE, 2)
    private val buttons = LinearLayout(context)

    init {
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(20), dp(12), dp(12), dp(12))
        background = round(0xFF1C1C1C.toInt(), 24)
        elevation = dp(6).toFloat()
        // What is under it is the map, and a finger that misses a button isn't meant for that.
        isClickable = true
        addView(LinearLayout(context).apply {
            orientation = VERTICAL
            addView(title)
            addView(words)
        }, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        addView(buttons)
    }

    fun show(voice: Voice) {
        // It is about to go, and keeps what it said until it has.
        if (voice.phase == Phase.IDLE) return
        title.text = voice.command?.label ?: context.getString(R.string.app_name)
        words.text = inWords(voice)
        buttons.removeAllViews()
        if (voice.phase == Phase.LISTENING && voice.options.isEmpty()) button(context.getString(R.string.bar_done), onDone)
        voice.options.take(MOST_BUTTONS).forEach { option -> button(option) { onAnswer(option) } }
    }

    private fun button(name: String, onClick: () -> Unit) {
        val button = text(20f, Color.BLACK, 1).apply {
            text = name
            gravity = Gravity.CENTER
            minWidth = dp(88)
            setPadding(dp(18), 0, dp(18), 0)
            background = round(Color.WHITE, 18)
            setOnClickListener { onClick() }
        }
        buttons.addView(button, LayoutParams(LayoutParams.WRAP_CONTENT, dp(64)).apply { marginStart = dp(10) })
    }

    private fun text(size: Float, color: Int, lines: Int) = TextView(context).apply {
        // Not the phone's text size: nobody holds the car's screen closer to read it.
        setTextSize(TypedValue.COMPLEX_UNIT_DIP, size)
        setTextColor(color)
        maxLines = lines
        ellipsize = TextUtils.TruncateAt.END
    }

    private fun round(color: Int, radius: Int) = GradientDrawable().apply {
        cornerRadius = dp(radius).toFloat()
        setColor(color)
    }

    companion object {
        private const val MOST_BUTTONS = 3

        fun place(context: Context, left: Int) = FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM).apply {
            val edge = (10 * context.resources.displayMetrics.density).toInt()
            setMargins(left + edge, edge, edge, edge)
        }
    }
}

/** What the bar says. Never nothing. */
internal fun inWords(voice: Voice): String = when (voice.phase) {
    Phase.LISTENING -> if (voice.heard.isNotBlank()) "${voice.heard}…" else voice.prompt.orEmpty().ifBlank { "Listening…" }
    else -> voice.text.ifBlank { voice.heard }.ifBlank { "One moment…" }
}
