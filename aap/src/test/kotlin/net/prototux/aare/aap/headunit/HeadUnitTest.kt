package net.prototux.aare.aap.headunit

import aap_protobuf.service.control.message.ServiceDiscoveryResponseOuterClass.ServiceDiscoveryResponse
import aap_protobuf.service.inputsource.message.InputReportOuterClass.InputReport
import aap_protobuf.service.inputsource.message.PointerActionOuterClass.PointerAction
import aap_protobuf.service.media.shared.message.UiConfigOuterClass.UiConfig
import aap_protobuf.service.media.sink.message.VideoConfigurationOuterClass.VideoConfiguration
import aap_protobuf.service.navigationstatus.message.NavigationStatusOuterClass.NavigationStatus.NavigationStatusEnum
import aap_protobuf.service.sensorsource.message.SensorBatchOuterClass.SensorBatch
import net.prototux.aare.aap.AapSession
import net.prototux.aare.aap.PhoneDescription
import net.prototux.aare.aap.PhoneIdentity
import net.prototux.aare.aap.ServiceChannel
import net.prototux.aare.aap.SocketTransport
import net.prototux.aare.aap.cert.SelfSignedCertificate
import net.prototux.aare.aap.channels.AudioChannel
import net.prototux.aare.aap.channels.InputChannel
import net.prototux.aare.aap.channels.MicrophoneChannel
import net.prototux.aare.aap.channels.NavigationStatusChannel
import net.prototux.aare.aap.channels.SensorChannel
import net.prototux.aare.aap.channels.VideoChannel
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.BlockingQueue
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

/** The car that Shotgun plays, with the phone that Shotgun plays. */
class HeadUnitTest {
    private lateinit var car: HeadUnit
    private lateinit var phone: AapSession
    private lateinit var phoneEnd: Socket
    private lateinit var video: VideoChannel
    private lateinit var nav: NavigationStatusChannel

    private val running = LinkedBlockingQueue<Unit>()
    private val screens = LinkedBlockingQueue<VideoConfiguration>()
    private val layouts = LinkedBlockingQueue<UiConfig>()
    private val touches = LinkedBlockingQueue<InputReport>()
    private val sensors = LinkedBlockingQueue<SensorBatch>()
    private val pictures = LinkedBlockingQueue<Pair<Boolean, ByteArray>>()
    private val ways = LinkedBlockingQueue<Boolean>()
    private val resizes = LinkedBlockingQueue<Unit>()
    private val ends = LinkedBlockingQueue<String>()

    private fun <T> BlockingQueue<T>.next(): T = checkNotNull(poll(5, TimeUnit.SECONDS)) { "nothing came" }

    @Before
    fun connect() {
        val server = ServerSocket(0)
        val carEnd = Socket("127.0.0.1", server.localPort)
        phoneEnd = server.accept()
        server.close()
        fun identity(name: String) = SelfSignedCertificate.generate(name).let { PhoneIdentity(it.certificate, it.keyPair.private) }
        phone = AapSession(SocketTransport(phoneEnd), identity("phone"), PhoneDescription("Phone", "Android", instanceId = "phone"), object : AapSession.Callbacks {
            override fun onServiceDiscovery(session: AapSession, response: ServiceDiscoveryResponse): List<ServiceChannel> = response.channelsList.map { service ->
                when {
                    service.hasMediaSinkService() && service.mediaSinkService.videoConfigsCount > 0 -> VideoChannel(service, object : VideoChannel.Listener {
                        override fun chooseConfiguration(configs: List<VideoConfiguration>, preferred: List<Int>) = 0
                        override fun onVideoStart(index: Int, config: VideoConfiguration) {
                            screens += config
                            video.sendCodecConfig(CONFIG, 0, CONFIG.size)
                        }

                        override fun onVideoFocus(projected: Boolean) {
                            if (projected) video.sendFrame(ByteArray(10) + FRAME, 10, FRAME.size, 0, true) {}
                        }

                        override fun onUiConfig(config: UiConfig, applied: () -> Unit) {
                            layouts += config
                            applied()
                        }

                        override fun onKeyFrameNeeded() = Unit
                    }).also { video = it }
                    service.hasMediaSinkService() -> AudioChannel(service)
                    service.hasMediaSourceService() -> MicrophoneChannel(service, object : MicrophoneChannel.Listener {
                        override fun onMicData(data: ByteArray, offset: Int, length: Int, timestampUs: Long) = error("It listens to nobody")
                    })
                    service.hasInputSourceService() -> InputChannel(service, object : InputChannel.Listener {
                        override fun onInput(report: InputReport) {
                            touches += report
                        }
                    })
                    service.hasSensorSourceService() -> SensorChannel(service, object : SensorChannel.Listener {
                        override fun onSensors(batch: SensorBatch) {
                            sensors += batch
                        }
                    })
                    service.hasNavigationStatusService() -> NavigationStatusChannel(service).also { nav = it }
                    else -> error("What is $service")
                }
            }

            override fun onRunning(session: AapSession) = running.put(Unit)
            override fun onClosed(session: AapSession, reason: String, error: Throwable?) = Unit
        })
        car = HeadUnit(SocketTransport(carEnd), identity("car"), 408, 552, 144, object : HeadUnit.Listener {
            override fun started() = Unit
            override fun resized() = resizes.put(Unit)
            override fun navigates(isOn: Boolean) {
                ways += isOn
            }

            override fun video(data: ByteArray, offset: Int, length: Int, isConfig: Boolean) {
                pictures += isConfig to data.copyOfRange(offset, offset + length)
            }

            override fun closed(why: String) {
                ends += why
            }
        })
        phone.start()
        thread(isDaemon = true) { car.run() }
        running.next()
    }

    @After
    fun disconnect() = car.close("the test is over")

    @Test
    fun `its screen is in the middle of a larger one`() {
        val screen = screens.next()
        assertEquals(listOf(872, 168, 144), listOf(screen.widthMargin, screen.heightMargin, screen.density))
    }

    @Test
    fun `it gets the pictures as they were`() {
        val came = HashMap<Boolean, ByteArray>()
        while (came.size < 2) pictures.next().let { (isConfig, bytes) -> came.putIfAbsent(isConfig, bytes) }
        assertArrayEquals(CONFIG, came[true])
        assertArrayEquals(FRAME, came[false])
    }

    @Test
    fun `a wider screen stays in the middle`() {
        screens.next()
        car.resize(728)
        val margins = layouts.next().margins
        assertEquals(listOf(276, 276, 84, 84), listOf(margins.left, margins.right, margins.top, margins.bottom))
        resizes.next()
    }

    @Test
    fun `a finger is where it is on its own screen`() {
        car.touch(PointerAction.ACTION_DOWN, 100, 200)
        val touch = touches.next().touchEvent
        assertEquals(PointerAction.ACTION_DOWN, touch.action)
        assertEquals(listOf(100, 200), touch.getPointerData(0).let { listOf(it.x, it.y) })
    }

    @Test
    fun `it says when the map shows the way`() {
        nav.status(NavigationStatusEnum.INACTIVE)
        assertFalse(ways.next())
        nav.status(NavigationStatusEnum.ACTIVE)
        assertTrue(ways.next())
    }

    @Test
    fun `it says when it is night`() {
        while (sensors.next().nightModeDataCount == 0) Unit
        car.night(true)
        assertTrue(sensors.next().getNightModeData(0).nightMode)
    }

    @Test
    fun `it leaves politely, and says so once`() {
        car.leave()
        assertEquals("left", ends.next())
        car.close("again")
        assertTrue(ends.isEmpty())
    }

    @Test
    fun `it notices when the phone is gone`() {
        phoneEnd.close()
        ends.next()
        car.touch(PointerAction.ACTION_DOWN, 1, 1)
        assertTrue(ends.isEmpty())
    }

    private companion object {
        val CONFIG = byteArrayOf(0, 0, 0, 1, 0x67, 1, 2, 3, 0, 0, 0, 1, 0x68, 4)
        val FRAME = ByteArray(40_000) { it.toByte() }.also { byteArrayOf(0, 0, 0, 1, 0x65).copyInto(it) }
    }
}
