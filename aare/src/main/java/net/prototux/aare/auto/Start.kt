package net.prototux.aare.auto

import kotlin.math.abs

/** What the button is filled with, by day and by night, and with what its fourteen seconds fill it up. Read from Google Maps 26.50 in Android Auto 18.2 on a Pixel 5, where both are the same for every place. */
private val DAY = intArrayOf(0x007b8d, 0x1b5b63)
private val NIGHT = intArrayOf(0x64bed0, 0xabd9e5)

private const val WIDE_DP = 100
private const val HIGH_DP = 59

/** How far off a colour may be, in each channel: the video blurs them. */
private const val OFF = 20

/**
 * The middle of the button with which Google Maps sets off, in [image], a picture of the map that is [width] wide; null when it isn't there. The car version of the map is video and says
 * nothing of its buttons, and where this one is depends on the place and on the room there is. So it is looked for by its colour and its size: a pill full of it, with nothing of it around.
 */
internal fun locateStart(image: IntArray, width: Int, dpi: Int): Pair<Int, Int>? =
    locate(image, width, dpi, DAY) ?: locate(image, width, dpi, NIGHT)

private fun locate(image: IntArray, width: Int, dpi: Int, colours: IntArray): Pair<Int, Int>? {
    val height = image.size / width
    val wide = WIDE_DP * dpi / 160
    val high = HIGH_DP * dpi / 160
    val around = high / 8
    // How many pixels have the colour above and to the left of each: so any field is counted with four of them.
    val sums = IntArray((width + 1) * (height + 1))
    for (y in 0 until height) {
        var row = 0
        for (x in 0 until width) {
            if (colours.any { isLike(image[y * width + x], it) }) row++
            sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row
        }
    }
    fun count(left: Int, top: Int, right: Int, bottom: Int) =
        sums[bottom * (width + 1) + right] - sums[top * (width + 1) + right] - sums[bottom * (width + 1) + left] + sums[top * (width + 1) + left]

    var best = 0
    var found: Pair<Int, Int>? = null
    for (top in around..height - high - around) for (left in around..width - wide - around) {
        val inside = count(left, top, left + wide, top + high)
        if (inside > best) {
            best = inside
            found = left to top
        }
    }
    val (left, top) = found ?: return null
    // Its round ends are an eighth of it, and the arrow on it some more.
    if (best < wide * high * 7 / 10) return null
    // More of it right beside: that is the sign that says where to turn, or water.
    if (count(left - around, top - around, left + wide + around, top + high + around) - best > best / 20) return null
    return left + wide / 2 to top + high / 2
}

private fun isLike(a: Int, b: Int) = abs((a shr 16 and 0xff) - (b shr 16 and 0xff)) <= OFF && abs((a shr 8 and 0xff) - (b shr 8 and 0xff)) <= OFF && abs((a and 0xff) - (b and 0xff)) <= OFF
