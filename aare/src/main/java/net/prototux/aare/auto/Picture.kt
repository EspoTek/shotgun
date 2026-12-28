package net.prototux.aare.auto

import android.media.MediaCodec
import android.media.MediaFormat
import android.view.Surface
import net.prototux.aare.aap.headunit.HeadUnit
import kotlin.concurrent.thread

/**
 * H.264 onto [surface]: each picture is shown as soon as it is there. [onFail] hears why there will be no more.
 * While it isn't [seen] none is: each would have the car's whole screen made and sent again.
 */
internal class Picture(surface: Surface, private val seen: () -> Boolean, private val onFail: (String) -> Unit) : AutoCloseable {
    private val codec = MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    /** Whether the surface still takes pictures. */
    @Volatile private var isOpen = true
    private val shows: Thread

    init {
        val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, HeadUnit.WIDTH, HeadUnit.HEIGHT)
        format.setInteger(MediaFormat.KEY_PRIORITY, 0)
        format.setInteger(MediaFormat.KEY_LOW_LATENCY, 1)
        codec.configure(format, surface, null, 0)
        codec.start()
        shows = thread(name = "auto-picture") {
            val about = MediaCodec.BufferInfo()
            try {
                while (isOpen) {
                    val i = codec.dequeueOutputBuffer(about, 20_000)
                    if (i >= 0) codec.releaseOutputBuffer(i, seen())
                }
            } catch (e: MediaCodec.CodecException) {
                onFail("its picture can't be shown: $e")
            }
        }
    }

    /** Throws [MediaCodec.CodecException]. */
    fun take(data: ByteArray, offset: Int, length: Int, isConfig: Boolean) {
        var i = -1
        while (i < 0) {
            if (!isOpen) return
            i = codec.dequeueInputBuffer(20_000)
        }
        codec.getInputBuffer(i)!!.put(data, offset, length)
        codec.queueInputBuffer(i, 0, length, System.nanoTime() / 1000, if (isConfig) MediaCodec.BUFFER_FLAG_CODEC_CONFIG else 0)
    }

    /** No more pictures. Once this returns the surface may go. */
    fun stop() {
        isOpen = false
        shows.join()
    }

    /** Only where [take] is called, too. */
    override fun close() {
        stop()
        codec.release()
    }
}
