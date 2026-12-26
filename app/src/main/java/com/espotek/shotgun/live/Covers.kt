package com.espotek.shotgun.live

import android.graphics.Bitmap
import java.io.ByteArrayOutputStream
import kotlin.math.roundToInt

/** The covers of what played lately, by number: `/_art/<n>.png` in a page. Any thread. */
object Covers {
    /** The longest side, in pixels. */
    private const val SIZE = 640

    /** A page may still be fading out the one before. */
    private const val KEPT = 4

    private class Cover(val number: Int, val picture: Bitmap) {
        val png: ByteArray by lazy { ByteArrayOutputStream().also { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray() }
    }

    private val kept = ArrayDeque<Cover>()

    /** Starts at the time, not at 1: a WebView keeps pictures from one run of the app to the next, by address. */
    private var next = (System.currentTimeMillis() / 1000).toInt()

    /** The picture `/_art/<n>.png`; null once it is long gone. Slow the first time, so not on the main thread. */
    fun open(n: Int): ByteArray? = synchronized(kept) { kept.firstOrNull { it.number == n } }?.png

    /** Its number. The same picture keeps the one it had: apps send it again with every change, as a new bitmap. */
    internal fun add(picture: Bitmap): Int {
        val scale = minOf(1f, SIZE.toFloat() / maxOf(picture.width, picture.height))
        fun scaled(side: Int) = (side * scale).roundToInt().coerceAtLeast(1)
        val small = Bitmap.createScaledBitmap(picture, scaled(picture.width), scaled(picture.height), true)
        synchronized(kept) {
            kept.firstOrNull { it.picture.sameAs(small) }?.let { return it.number }
            if (kept.size == KEPT) kept.removeFirst()
            return next++.also { kept.addLast(Cover(it, small)) }
        }
    }
}
