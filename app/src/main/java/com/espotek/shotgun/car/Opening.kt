package com.espotek.shotgun.car

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.os.SystemClock
import android.view.View
import android.view.animation.OvershootInterpolator
import com.espotek.shotgun.R
import com.espotek.shotgun.themes.Theme
import com.espotek.shotgun.themes.argb
import kotlin.math.pow

/**
 * Shifty comes riding in, once, when the car first shows this: two seconds, in the colours of the [theme], and the only thing that ever moves on the car's
 * screen. The page draws itself under it meanwhile. It stands still until [start], because a car can take seconds to show anything, and is over with [onOver].
 */
@SuppressLint("ViewConstructor") // Never made from a layout file.
internal class Opening(context: Context, theme: Theme, private val onOver: () -> Unit) : View(context) {
    private val ground = argb(theme.manifest.background)
    private val bright = theme.manifest.swatch.map(::argb).maxBy { contrast(it, ground) }
    private val accent = theme.manifest.swatch.map(::argb).filter { it != bright && contrast(it, ground) > 2.5 }.maxByOrNull { colourfulness(it) } ?: bright
    private val shifty = context.getDrawable(R.drawable.shifty)!!
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val letters = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.create("sans-serif-black", Typeface.NORMAL)
        color = bright
    }
    private val bounce = OvershootInterpolator(1.6f)
    private var startedAt: Long? = null

    fun start() {
        if (startedAt != null) return
        startedAt = SystemClock.uptimeMillis()
        invalidate()
    }

    /** How far something is that takes [ms] from [from] on: 0 to 1. */
    private fun part(now: Long, from: Long, ms: Long) = ((now - from).toFloat() / ms).coerceIn(0f, 1f)

    override fun onDraw(canvas: Canvas) {
        val now = startedAt?.let { SystemClock.uptimeMillis() - it } ?: 0L
        val gone = part(now, FADES, OVER - FADES)
        canvas.drawColor(ground and 0xffffff or ((255 * (1 - gone)).toInt() shl 24))
        paint.alpha = 255
        if (gone == 0f) picture(canvas, now)
        if (startedAt == null) return
        // Not from in here: it takes this view away.
        if (now < OVER) postInvalidateOnAnimation() else post(onOver)
    }

    private fun picture(canvas: Canvas, now: Long) {
        val w = width.toFloat()
        val h = height.toFloat()

        // The line down the road, which slows down as he arrives.
        val left = 1 - part(now, 0, STOPS)
        val dash = w * .09f
        val road = h * .60f
        paint.color = accent
        val moved = -w * 1.9f * left.pow(2)
        var x = moved.mod(dash * 2) - dash * 2
        while (x < w) {
            canvas.drawRect(x, road, x + dash, road + h * .018f, paint)
            x += dash * 2
        }

        val tall = h * .36f
        val wide = tall * shifty.intrinsicWidth / shifty.intrinsicHeight
        val come = bounce.getInterpolation(part(now, COMES, STOPS - COMES))
        // He trots until he is there: two steps of his own pixels, up and down.
        val step = if (now < STOPS && now / 90 % 2 == 0L) tall / 17 else 0f
        val at = w + (w / 2 - wide / 2 - w) * come
        shifty.setBounds(at.toInt(), (road - tall - step).toInt(), (at + wide).toInt(), (road - step).toInt())
        shifty.draw(canvas)

        letters.textSize = h * .2f
        val space = h * .02f
        val sizes = NAME.map { letters.measureText("$it") }
        var pen = (w - sizes.sum() - space * (NAME.length - 1)) / 2
        NAME.forEachIndexed { i, letter ->
            val up = part(now, SPELLS + i * 55L, 240)
            if (up > 0) {
                canvas.save()
                val size = bounce.getInterpolation(up)
                canvas.scale(size, size, pen + sizes[i] / 2, h * .88f)
                canvas.drawText("$letter", pen, h * .88f, letters)
                canvas.restore()
            }
            pen += sizes[i] + space
        }
    }

    private companion object {
        const val NAME = "SHOTGUN"

        // In ms from the start.
        const val COMES = 100L
        const val STOPS = 950L
        const val SPELLS = 650L
        const val FADES = 1_800L
        const val OVER = 2_000L

        fun contrast(a: Int, b: Int): Float {
            val (dark, light) = listOf(Color.luminance(a), Color.luminance(b)).sorted()
            return (light + .05f) / (dark + .05f)
        }

        fun colourfulness(color: Int): Int = listOf(Color.red(color), Color.green(color), Color.blue(color)).let { it.max() - it.min() }
    }
}
