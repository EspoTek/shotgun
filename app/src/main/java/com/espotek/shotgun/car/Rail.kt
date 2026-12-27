package com.espotek.shotgun.car

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.drawable.Drawable
import android.view.Gravity
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.Space
import com.espotek.shotgun.R

/** A strip beside the map: back to the page, and for good. */
@SuppressLint("ViewConstructor") // Never made from a layout file.
internal class Rail(context: Context, onHome: () -> Unit, onClose: () -> Unit) : LinearLayout(context) {
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
    val wide = dp(72)

    init {
        orientation = VERTICAL
        gravity = Gravity.CENTER_HORIZONTAL
        setBackgroundColor(Color.BLACK)
        addView(button(context.packageManager.getApplicationIcon(context.packageName), R.string.rail_home, onHome))
        addView(Space(context), LayoutParams(0, 0, 1f))
        addView(button(context.getDrawable(R.drawable.ic_close)!!, R.string.rail_close, onClose))
    }

    private fun button(icon: Drawable, name: Int, onClick: () -> Unit) = ImageView(context).apply {
        setImageDrawable(icon)
        contentDescription = context.getString(name)
        setPadding(dp(12), dp(12), dp(12), dp(12))
        layoutParams = LayoutParams(dp(72), dp(76))
        setOnClickListener { onClick() }
    }
}
