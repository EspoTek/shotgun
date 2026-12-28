package net.prototux.aare.aap.headunit

import aap_protobuf.service.ServiceOuterClass.Service
import aap_protobuf.service.control.message.AudioFocusNotificationOuterClass.AudioFocusNotification
import aap_protobuf.service.control.message.AudioFocusRequestOuterClass.AudioFocusRequest
import aap_protobuf.service.control.message.AudioFocusRequestTypeOuterClass.AudioFocusRequestType
import aap_protobuf.service.control.message.AudioFocusStateTypeOuterClass.AudioFocusStateType
import aap_protobuf.service.control.message.AuthResponseOuterClass.AuthResponse
import aap_protobuf.service.control.message.ByeByeReasonOuterClass.ByeByeReason
import aap_protobuf.service.control.message.ByeByeRequestOuterClass.ByeByeRequest
import aap_protobuf.service.control.message.ByeByeResponseOuterClass.ByeByeResponse
import aap_protobuf.service.control.message.ChannelOpenResponseOuterClass.ChannelOpenResponse
import aap_protobuf.service.control.message.ConnectionConfigurationOuterClass.ConnectionConfiguration
import aap_protobuf.service.control.message.DriverPositionOuterClass.DriverPosition
import aap_protobuf.service.control.message.HeadUnitInfoOuterClass.HeadUnitInfo
import aap_protobuf.service.control.message.NavFocusNotificationOuterClass.NavFocusNotification
import aap_protobuf.service.control.message.NavFocusTypeOuterClass.NavFocusType
import aap_protobuf.service.control.message.PingConfigurationOuterClass.PingConfiguration
import aap_protobuf.service.control.message.PingRequestOuterClass.PingRequest
import aap_protobuf.service.control.message.PingResponseOuterClass.PingResponse
import aap_protobuf.service.control.message.ServiceDiscoveryResponseOuterClass.ServiceDiscoveryResponse
import aap_protobuf.service.control.message.UpdateUiConfigRequestOuterClass.UpdateUiConfigRequest
import aap_protobuf.service.inputsource.InputSourceServiceOuterClass.InputSourceService
import aap_protobuf.service.inputsource.message.InputReportOuterClass.InputReport
import aap_protobuf.service.inputsource.message.KeyEventOuterClass.KeyEvent
import aap_protobuf.service.inputsource.message.PointerActionOuterClass.PointerAction
import aap_protobuf.service.inputsource.message.TouchEventOuterClass.TouchEvent
import aap_protobuf.service.media.shared.message.AudioConfigurationOuterClass.AudioConfiguration
import aap_protobuf.service.media.shared.message.ConfigOuterClass.Config
import aap_protobuf.service.media.shared.message.InsetsOuterClass.Insets
import aap_protobuf.service.media.shared.message.MediaCodecTypeOuterClass.MediaCodecType
import aap_protobuf.service.media.shared.message.StartOuterClass.Start
import aap_protobuf.service.media.shared.message.UiConfigOuterClass.UiConfig
import aap_protobuf.service.media.sink.MediaSinkServiceOuterClass.MediaSinkService
import aap_protobuf.service.media.sink.message.AudioStreamTypeOuterClass.AudioStreamType
import aap_protobuf.service.media.sink.message.KeyBindingResponseOuterClass.KeyBindingResponse
import aap_protobuf.service.media.sink.message.VideoCodecResolutionTypeOuterClass.VideoCodecResolutionType
import aap_protobuf.service.media.sink.message.VideoConfigurationOuterClass.VideoConfiguration
import aap_protobuf.service.media.sink.message.VideoFrameRateTypeOuterClass.VideoFrameRateType
import aap_protobuf.service.media.source.MediaSourceServiceOuterClass.MediaSourceService
import aap_protobuf.service.media.source.message.AckOuterClass.Ack
import aap_protobuf.service.media.source.message.MicrophoneResponseOuterClass.MicrophoneResponse
import aap_protobuf.service.media.video.message.VideoFocusModeOuterClass.VideoFocusMode
import aap_protobuf.service.media.video.message.VideoFocusNotificationOuterClass.VideoFocusNotification
import aap_protobuf.service.navigationstatus.NavigationStatusServiceOuterClass.NavigationStatusService
import aap_protobuf.service.navigationstatus.message.NavigationStatusOuterClass.NavigationStatus
import aap_protobuf.service.navigationstatus.message.NavigationStatusStartOuterClass.NavigationStatusStart
import aap_protobuf.service.sensorsource.SensorSourceServiceOuterClass.SensorSourceService
import aap_protobuf.service.sensorsource.message.DrivingStatusDataOuterClass.DrivingStatusData
import aap_protobuf.service.sensorsource.message.NightModeDataOuterClass.NightModeData
import aap_protobuf.service.sensorsource.message.SensorBatchOuterClass.SensorBatch
import aap_protobuf.service.sensorsource.message.SensorOuterClass.Sensor
import aap_protobuf.service.sensorsource.message.SensorRequestOuterClass.SensorRequest
import aap_protobuf.service.sensorsource.message.SensorResponseOuterClass.SensorResponse
import aap_protobuf.service.sensorsource.message.SensorTypeOuterClass.SensorType
import aap_protobuf.shared.MessageStatusOuterClass.MessageStatus
import com.google.protobuf.MessageLite
import net.prototux.aare.aap.AapMessage
import net.prototux.aare.aap.ControlMsg
import net.prototux.aare.aap.Cryptor
import net.prototux.aare.aap.FrameReader
import net.prototux.aare.aap.FrameWriter
import net.prototux.aare.aap.InputMsg
import net.prototux.aare.aap.MediaMsg
import net.prototux.aare.aap.NavStatusMsg
import net.prototux.aare.aap.PhoneIdentity
import net.prototux.aare.aap.SensorMsg
import net.prototux.aare.aap.Transport
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean

/**
 * The car's end of the protocol: a screen of [width] x [height] with a finger on it, and nothing else. Google's Android Auto, on this same phone, draws the
 * car version of a map on it. Cut out of AARE's desktop head unit.
 */
class HeadUnit(private val transport: Transport, identity: PhoneIdentity, @Volatile private var width: Int, private val height: Int, private val dpi: Int, private val listener: Listener) {
    interface Listener {
        fun started()

        /** The map is up, and says whether it shows the way somewhere: each time that changes. */
        fun navigates(isOn: Boolean)

        /** What was asked with [resize] is done, and drawn. */
        fun resized()

        /** A piece of H.264: [isConfig] when it says how to read what follows. Read it before returning. */
        fun video(data: ByteArray, offset: Int, length: Int, isConfig: Boolean)

        /** Once, and last. */
        fun closed(why: String)
    }

    private val cryptor = Cryptor(identity.certificate, identity.privateKey, identity.chain, client = true)
    @Volatile private var isSecret = false
    private val reader = FrameReader(transport.input) { if (isSecret) cryptor else null }
    private val writer = FrameWriter(transport.output) { if (isSecret) cryptor else null }
    private val writing = Any()
    private val isClosed = AtomicBoolean(false)
    private val sessions = ConcurrentHashMap<Int, Int>()
    private val sensors = ConcurrentHashMap.newKeySet<SensorType>()
    @Volatile private var isNight = false

    /** Blocks for as long as the session lasts. */
    fun run() {
        try {
            plain(ControlMsg.VERSION_REQUEST, byteArrayOf(0, 1, 0, 7))
            while (!isClosed.get()) handle(reader.read())
        } catch (e: IOException) {
            close("the connection is gone: $e")
        }
    }

    fun close(why: String) {
        if (!isClosed.compareAndSet(false, true)) return
        transport.close()
        listener.closed(why)
    }

    /** As a car does that is switched off. The phone answers, and that closes it: see [run]. */
    fun leave() = send(0, ControlMsg.BYEBYE_REQUEST, ByeByeRequest.newBuilder().setReason(ByeByeReason.USER_SELECTION).build())

    /** The screen is [width] wide from now on. */
    fun resize(width: Int) {
        this.width = width
        val margins = Insets.newBuilder().setLeft(left).setRight(WIDTH - width - left).setTop(top).setBottom(HEIGHT - height - top)
        send(VIDEO, MediaMsg.UPDATE_UI_CONFIG_REQUEST, UpdateUiConfigRequest.newBuilder().setUiConfig(UiConfig.newBuilder().setMargins(margins)).build())
    }

    /** At [x] and [y] of the screen, not of all of what is sent. */
    fun touch(action: PointerAction, x: Int, y: Int) = send(
        INPUT, InputMsg.INPUT_REPORT, InputReport.newBuilder().setTimestamp(System.nanoTime() / 1000).setTouchEvent(
            TouchEvent.newBuilder().setAction(action).setActionIndex(0).addPointerData(TouchEvent.Pointer.newBuilder().setX(x).setY(y).setPointerId(0)),
        ).build(),
    )

    fun press(key: Int) = listOf(true, false).forEach { isDown ->
        val event = KeyEvent.newBuilder().addKeys(KeyEvent.Key.newBuilder().setKeycode(key).setDown(isDown).setMetastate(0).setLongpress(false))
        send(INPUT, InputMsg.INPUT_REPORT, InputReport.newBuilder().setTimestamp(System.nanoTime() / 1000).setKeyEvent(event).build())
    }

    fun night(isNight: Boolean) {
        this.isNight = isNight
        if (SensorType.SENSOR_NIGHT_MODE in sensors) sense(SensorBatch.newBuilder().addNightModeData(NightModeData.newBuilder().setNightMode(isNight)))
    }

    private fun handle(m: AapMessage) = when {
        m.channel == 0 && !m.control -> control(m)
        m.control && m.id == ControlMsg.CHANNEL_OPEN_REQUEST -> {
            send(m.channel, ControlMsg.CHANNEL_OPEN_RESPONSE, ChannelOpenResponse.newBuilder().setStatus(MessageStatus.STATUS_SUCCESS).build(), isControl = true)
            if (m.channel == NAV) send(NAV, NavStatusMsg.START, NavigationStatusStart.getDefaultInstance())
            Unit
        }
        m.channel == VIDEO || m.channel == VOICE -> media(m)
        m.channel == NAV && m.id == NavStatusMsg.STATUS -> listener.navigates(NavigationStatus.parseFrom(m.bodyBytes()).status in listOf(NavigationStatus.NavigationStatusEnum.ACTIVE, NavigationStatus.NavigationStatusEnum.REROUTING))
        m.channel == MIC && m.id == MediaMsg.SETUP -> send(MIC, MediaMsg.CONFIG, Config.newBuilder().setStatus(Config.Status.STATUS_READY).setMaxUnacked(2).build())
        // Android Auto takes no car without a microphone. It gets nothing from this one: Shotgun is who listens.
        m.channel == MIC && m.id == MediaMsg.MICROPHONE_REQUEST -> send(MIC, MediaMsg.MICROPHONE_RESPONSE, MicrophoneResponse.newBuilder().setStatus(-1).setSessionId(0).build())
        m.channel == INPUT && m.id == InputMsg.KEY_BINDING_REQUEST -> send(INPUT, InputMsg.KEY_BINDING_RESPONSE, KeyBindingResponse.newBuilder().setStatus(0).build())
        m.channel == SENSORS && m.id == SensorMsg.REQUEST -> sensor(SensorRequest.parseFrom(m.bodyBytes()).type)
        else -> Unit
    }

    private fun control(m: AapMessage) {
        when (m.id) {
            ControlMsg.VERSION_RESPONSE -> {
                cryptor.beginHandshake()
                plain(ControlMsg.ENCAPSULATED_SSL, cryptor.handshake(ByteArray(0)))
            }
            ControlMsg.ENCAPSULATED_SSL -> {
                val answer = cryptor.handshake(m.bodyBytes())
                if (answer.isNotEmpty()) plain(ControlMsg.ENCAPSULATED_SSL, answer)
                if (cryptor.handshakeDone && !isSecret) {
                    plain(ControlMsg.AUTH_COMPLETE, AuthResponse.newBuilder().setStatus(0).build().toByteArray())
                    isSecret = true
                }
            }
            ControlMsg.SERVICE_DISCOVERY_REQUEST -> send(0, ControlMsg.SERVICE_DISCOVERY_RESPONSE, car())
            ControlMsg.PING_REQUEST -> send(0, ControlMsg.PING_RESPONSE, PingResponse.newBuilder().setTimestamp(PingRequest.parseFrom(m.bodyBytes()).timestamp).build())
            ControlMsg.AUDIO_FOCUS_REQUEST -> {
                val state = when (AudioFocusRequest.parseFrom(m.bodyBytes()).audioFocusType) {
                    AudioFocusRequestType.AUDIO_FOCUS_RELEASE -> AudioFocusStateType.AUDIO_FOCUS_STATE_LOSS
                    AudioFocusRequestType.AUDIO_FOCUS_GAIN_TRANSIENT, AudioFocusRequestType.AUDIO_FOCUS_GAIN_TRANSIENT_MAY_DUCK -> AudioFocusStateType.AUDIO_FOCUS_STATE_GAIN_TRANSIENT
                    else -> AudioFocusStateType.AUDIO_FOCUS_STATE_GAIN
                }
                send(0, ControlMsg.AUDIO_FOCUS_NOTIFICATION, AudioFocusNotification.newBuilder().setFocusState(state).setUnsolicited(false).build())
            }
            ControlMsg.NAV_FOCUS_REQUEST -> send(0, ControlMsg.NAV_FOCUS_NOTIFICATION, NavFocusNotification.newBuilder().setFocusType(NavFocusType.NAV_FOCUS_PROJECTED).build())
            ControlMsg.BYEBYE_REQUEST -> {
                send(0, ControlMsg.BYEBYE_RESPONSE, ByeByeResponse.getDefaultInstance())
                close("Android Auto ended it")
            }
            ControlMsg.BYEBYE_RESPONSE -> close("left")
        }
    }

    private fun media(m: AapMessage) {
        when (m.id) {
            MediaMsg.SETUP -> {
                send(m.channel, MediaMsg.CONFIG, Config.newBuilder().setStatus(Config.Status.STATUS_READY).setMaxUnacked(4).addConfigurationIndices(0).build())
                if (m.channel == VIDEO) focus()
            }
            MediaMsg.START -> {
                sessions[m.channel] = Start.parseFrom(m.bodyBytes()).sessionId
                if (m.channel == VIDEO) listener.started()
            }
            MediaMsg.VIDEO_FOCUS_REQUEST -> focus()
            MediaMsg.UPDATE_UI_CONFIG_REPLY -> listener.resized()
            MediaMsg.CODEC_CONFIG -> listener.video(m.body, m.bodyOffset, m.bodyLength, isConfig = true)
            MediaMsg.DATA -> {
                // The time it was made comes first.
                if (m.channel == VIDEO) listener.video(m.body, m.bodyOffset + 8, m.bodyLength - 8, isConfig = false)
                send(m.channel, MediaMsg.ACK, Ack.newBuilder().setSessionId(sessions.getValue(m.channel)).setAck(1).build())
            }
        }
    }

    private fun focus() = send(VIDEO, MediaMsg.VIDEO_FOCUS_NOTIFICATION, VideoFocusNotification.newBuilder().setFocus(VideoFocusMode.VIDEO_FOCUS_PROJECTED).setUnsolicited(false).build())

    private fun sensor(type: SensorType) {
        sensors += type
        send(SENSORS, SensorMsg.RESPONSE, SensorResponse.newBuilder().setStatus(MessageStatus.STATUS_SUCCESS).build())
        if (type == SensorType.SENSOR_NIGHT_MODE) night(isNight)
        // The car says itself what may be done while it drives.
        if (type == SensorType.SENSOR_DRIVING_STATUS_DATA) sense(SensorBatch.newBuilder().addDrivingStatusData(DrivingStatusData.newBuilder().setStatus(0)))
    }

    private fun sense(batch: SensorBatch.Builder) = send(SENSORS, SensorMsg.BATCH, batch.build())

    /** What this car has. Android Auto draws at a few sizes only, and leaves a margin round what is smaller: see [LEFT] and [TOP]. */
    private fun car(): ServiceDiscoveryResponse {
        fun service(id: Int) = Service.newBuilder().setId(id)
        fun pcm() = AudioConfiguration.newBuilder().setSamplingRate(16_000).setNumberOfBits(16).setNumberOfChannels(1)
        return ServiceDiscoveryResponse.newBuilder()
            .setHeadunitInfo(HeadUnitInfo.newBuilder().setMake("Shotgun").setModel("Shotgun").setYear("2026").setHeadUnitMake("Shotgun").setHeadUnitModel("Shotgun").setHeadUnitSoftwareVersion("1").setVehicleId("shotgun"))
            .setDisplayName("Shotgun")
            .setDriverPosition(DriverPosition.DRIVER_POSITION_RIGHT)
            .setConnectionConfiguration(ConnectionConfiguration.newBuilder().setPingConfiguration(PingConfiguration.newBuilder().setIntervalMs(1000).setTimeoutMs(5000).setTrackedPingCount(5).setHighLatencyThresholdMs(500)))
            .addChannels(
                service(VIDEO).setMediaSinkService(
                    MediaSinkService.newBuilder().setAvailableType(MediaCodecType.MEDIA_CODEC_VIDEO_H264_BP).addVideoConfigs(
                        VideoConfiguration.newBuilder().setCodecResolution(VideoCodecResolutionType.VIDEO_1280x720).setFrameRate(VideoFrameRateType.VIDEO_FPS_30)
                            .setDensity(dpi).setWidthMargin(WIDTH - width).setHeightMargin(HEIGHT - height),
                    ),
                ),
            )
            // It takes no car without a speaker, either.
            .addChannels(
                service(VOICE).setMediaSinkService(
                    MediaSinkService.newBuilder().setAvailableType(MediaCodecType.MEDIA_CODEC_AUDIO_PCM).setAudioType(AudioStreamType.AUDIO_STREAM_GUIDANCE)
                        .addAudioConfigs(pcm()),
                ),
            )
            .addChannels(service(MIC).setMediaSourceService(MediaSourceService.newBuilder().setAvailableType(MediaCodecType.MEDIA_CODEC_AUDIO_PCM).setAudioConfig(pcm())))
            .addChannels(service(NAV).setNavigationStatusService(NavigationStatusService.newBuilder().setMinimumIntervalMs(500).setType(NavigationStatusService.InstrumentClusterType.ENUM)))
            .addChannels(service(INPUT).setInputSourceService(InputSourceService.newBuilder().addAllKeycodesSupported(KEYS).addTouchscreen(InputSourceService.TouchScreen.newBuilder().setWidth(width).setHeight(height))))
            .addChannels(service(SENSORS).setSensorSourceService(SensorSourceService.newBuilder().apply {
                for (type in listOf(SensorType.SENSOR_DRIVING_STATUS_DATA, SensorType.SENSOR_NIGHT_MODE)) addSensors(Sensor.newBuilder().setSensorType(type))
            }))
            .build()
    }

    private fun plain(id: Int, body: ByteArray) = synchronized(writing) { writer.write(0, false, false, AapMessage.plaintext(id, body)) }

    private fun send(channel: Int, id: Int, body: MessageLite, isControl: Boolean = false) {
        if (isClosed.get() || !isSecret) return
        try {
            synchronized(writing) { writer.write(channel, isControl, true, AapMessage.plaintext(id, body.toByteArray())) }
        } catch (e: IOException) {
            close("it can't be reached: $e")
        }
    }

    /** Where the screen is in what Android Auto sends. */
    private val left get() = (WIDTH - width) / 2
    private val top get() = (HEIGHT - height) / 2

    companion object {
        const val WIDTH = 1280
        const val HEIGHT = 720

        /** What Android calls KEYCODE_NAVIGATION in a car: the map. */
        const val KEY_MAP = 65538
        const val KEY_HOME = 3
        const val KEY_BACK = 4
        private val KEYS = listOf(KEY_HOME, KEY_BACK, KEY_MAP)
        private const val VIDEO = 1
        private const val VOICE = 2
        private const val INPUT = 3
        private const val SENSORS = 4
        private const val MIC = 5
        private const val NAV = 6
    }
}
