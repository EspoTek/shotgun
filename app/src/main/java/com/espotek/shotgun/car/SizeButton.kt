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

/** On the map, where Google Maps leaves room whatever it shows: it fills the screen, or makes room for the page. It looks like the map's own buttons. */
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

    /** In the corner of a small map that is by the driver, and on a wide one above the speed and the maker's name: its turns can be at the top of either side. */
    fun place(isWide: Boolean, waze: Boolean) {
        setImageResource(if (isWide) R.drawable.ic_smaller else R.drawable.ic_larger)
        contentDescription = context.getString(if (isWide) R.string.map_smaller else R.string.map_larger)
        layoutParams = FrameLayout.LayoutParams(dp(56), dp(56),
            (if (waze) Gravity.CENTER_VERTICAL else Gravity.BOTTOM) or if (isWide) Gravity.START else Gravity.END).apply {
            setMargins(dp(10), 0, dp(12), if (waze) 0 else dp(if (isWide) 124 else 16))
        }
    }
}
