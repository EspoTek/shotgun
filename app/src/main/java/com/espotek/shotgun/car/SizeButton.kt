package com.espotek.shotgun.car

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.ShapeDrawable
import android.graphics.drawable.shapes.OvalShape
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.ImageView
import com.espotek.shotgun.R

/** On the map, in the corner that Google Maps leaves empty: it fills the screen, or makes room for the page. It looks like the map's own buttons. */
@SuppressLint("ViewConstructor") // Never made from a layout file.
internal class SizeButton(context: Context, onClick: () -> Unit) : ImageView(context) {
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

    init {
        setPadding(dp(15), dp(15), dp(15), dp(15))
        background = ShapeDrawable(OvalShape())
        elevation = dp(4).toFloat()
        setOnClickListener { onClick() }
    }

    fun night(isNight: Boolean) {
        (background as ShapeDrawable).paint.color = if (isNight) Color.rgb(0x20, 0x21, 0x24) else Color.WHITE
        imageTintList = ColorStateList.valueOf(if (isNight) Color.WHITE else Color.rgb(0x20, 0x21, 0x24))
        invalidate()
    }

    /** At the bottom of a map with a page of [beside] next to it, away from the turns; at the top of a wide one, whose buttons are on the driver's side. */
    fun place(isWide: Boolean, beside: Int) {
        setImageResource(if (isWide) R.drawable.ic_smaller else R.drawable.ic_larger)
        contentDescription = context.getString(if (isWide) R.string.map_smaller else R.string.map_larger)
        layoutParams = FrameLayout.LayoutParams(dp(56), dp(56), if (isWide) Gravity.TOP or Gravity.START else Gravity.BOTTOM or Gravity.END).apply {
            setMargins(dp(16), dp(16), (if (isWide) 0 else beside) + dp(12), dp(16))
        }
    }
}
