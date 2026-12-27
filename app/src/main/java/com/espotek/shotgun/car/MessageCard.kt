package com.espotek.shotgun.car

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.espotek.shotgun.live.Message

/** A new message, along the top of the map: the page has its own, and isn't seen then. */
@SuppressLint("ViewConstructor") // Never made from a layout file.
internal class MessageCard(context: Context, onTap: () -> Unit) : LinearLayout(context) {
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
    private val icon = ImageView(context)
    private val from = text(20f, 0xFFB8B8B8.toInt(), 1)
    private val words = text(24f, Color.WHITE, 3)

    init {
        gravity = Gravity.CENTER_VERTICAL
        setPadding(dp(16), dp(12), dp(20), dp(12))
        background = GradientDrawable().apply {
            cornerRadius = dp(24).toFloat()
            setColor(0xFF1C1C1C.toInt())
        }
        elevation = dp(6).toFloat()
        addView(icon, LayoutParams(dp(52), dp(52)).apply { marginEnd = dp(16) })
        addView(LinearLayout(context).apply {
            orientation = VERTICAL
            addView(from)
            addView(words)
        }, LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
        setOnClickListener { onTap() }
    }

    fun show(message: Message) {
        icon.visibility = if (message.appIcon == null) GONE else VISIBLE
        icon.setImageDrawable(message.appIcon?.let { context.packageManager.getApplicationIcon(it.removePrefix("/_app/").removeSuffix(".png")) })
        from.text = message.from
        words.text = message.text
    }

    private fun text(size: Float, color: Int, lines: Int) = TextView(context).apply {
        setTextSize(TypedValue.COMPLEX_UNIT_DIP, size)
        setTextColor(color)
        maxLines = lines
        ellipsize = TextUtils.TruncateAt.END
    }

    companion object {
        fun place(context: Context, left: Int) = FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP).apply {
            val edge = (10 * context.resources.displayMetrics.density).toInt()
            setMargins(left + edge, edge, edge, edge)
        }
    }
}
