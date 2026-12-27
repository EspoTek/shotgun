package net.prototux.aare.audio

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder

class DownmixTest {
    private fun pcm(vararg samples: Int) = ByteBuffer.allocate(samples.size * 2).order(ByteOrder.LITTLE_ENDIAN).apply { samples.forEach { putShort(it.toShort()) } }.array()

    @Test
    fun `two channels become their mean`() = assertArrayEquals(pcm(150, -150), MicRouter.downmixResample(pcm(100, 200, -100, -200), 0, 8, 16_000, 2))

    @Test
    fun `a faster microphone gives a third as much`() = assertEquals(2 * 160, MicRouter.downmixResample(ByteArray(2 * 480), 0, 2 * 480, 48_000, 1).size)
}
