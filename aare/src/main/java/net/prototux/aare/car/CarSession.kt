package net.prototux.aare.car

import aap_protobuf.service.ServiceOuterClass.Service
import aap_protobuf.service.control.message.AudioFocusNotificationOuterClass.AudioFocusNotification
import aap_protobuf.service.control.message.AudioFocusStateTypeOuterClass.AudioFocusStateType
import aap_protobuf.service.control.message.ServiceDiscoveryResponseOuterClass.ServiceDiscoveryResponse
import aap_protobuf.service.inputsource.message.InputReportOuterClass.InputReport
import aap_protobuf.service.media.shared.message.AudioConfigurationOuterClass.AudioConfiguration
import aap_protobuf.service.media.shared.message.MediaCodecTypeOuterClass.MediaCodecType
import aap_protobuf.service.media.shared.message.UiConfigOuterClass.UiConfig
import aap_protobuf.service.media.sink.message.AudioStreamTypeOuterClass.AudioStreamType
import aap_protobuf.service.media.sink.message.VideoCodecResolutionTypeOuterClass.VideoCodecResolutionType
import aap_protobuf.service.media.sink.message.VideoConfigurationOuterClass.VideoConfiguration
import aap_protobuf.service.media.sink.message.VideoFrameRateTypeOuterClass.VideoFrameRateType
import aap_protobuf.service.media.video.message.VideoFocusModeOuterClass.VideoFocusMode
import aap_protobuf.service.mediaplayback.message.MediaPlaybackMetadataOuterClass.MediaPlaybackMetadata
import aap_protobuf.service.mediaplayback.message.MediaPlaybackStatusOuterClass.MediaPlaybackStatus
import aap_protobuf.service.sensorsource.message.SensorBatchOuterClass.SensorBatch
import android.bluetooth.BluetoothAdapter
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.KeyEvent
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import net.prototux.aare.DiagLog
import net.prototux.aare.PinnedHeadUnits
import net.prototux.aare.SessionAapLog
import net.prototux.aare.aap.AapSession
import net.prototux.aare.aap.CertificateRefusal
import net.prototux.aare.aap.PhoneDescription
import net.prototux.aare.aap.PhoneIdentity
import net.prototux.aare.aap.PinRefusal
import net.prototux.aare.aap.ServiceChannel
import net.prototux.aare.aap.SessionOptions
import net.prototux.aare.aap.Transport
import net.prototux.aare.aap.channels.AudioChannel
import net.prototux.aare.aap.channels.BluetoothChannel
import net.prototux.aare.aap.channels.InputChannel
import net.prototux.aare.aap.channels.MediaPlaybackChannel
import net.prototux.aare.aap.channels.MicrophoneChannel
import net.prototux.aare.aap.channels.SensorChannel
import net.prototux.aare.aap.channels.VideoChannel
import net.prototux.aare.audio.AudioChannelSink
import net.prototux.aare.audio.AudioPolicyCapture
import net.prototux.aare.audio.CaptureRestartLimiter
import net.prototux.aare.audio.CarAudioOut
import net.prototux.aare.audio.GUIDANCE_USAGES
import net.prototux.aare.audio.MEDIA_USAGES
import net.prototux.aare.audio.MicHandle
import net.prototux.aare.audio.MicRouter
import net.prototux.aare.audio.PolicySource
import net.prototux.aare.audio.StartSilence
import net.prototux.aare.calls.HandsFree
import net.prototux.aare.privileged.Privileged
import net.prototux.aare.video.BitrateController
import net.prototux.aare.video.ProjectionDisplay
import net.prototux.aare.video.VideoCodecKind
import net.prototux.aare.video.VideoEncoder
import java.io.ByteArrayOutputStream

/**
 * One connection to a head unit: Android Auto's protocol on one side, and the app ([CarFront]) on the other. Cut down
 * from AARE's session of the same name to one screen, the sound by way of Shizuku, the microphone and the buttons.
 */
class CarSession(
    private val context: Context,
    transport: Transport,
    identity: PhoneIdentity,
    instanceId: String,
    private val front: CarFront,
    private val wireless: Boolean,
    /**
     * Who the head unit is among the certificates the owner has trusted; null to take any. That is for a car that is paired over Bluetooth:
     * the pairing already says who it is, and an adapter can show its own certificate one day and the car's another.
     */
    trustedAs: String?,
    private val listener: Listener,
) : AapSession.Callbacks, Car {

    interface Listener {
        /** The car has said what it is. */
        fun onConnected(session: CarSession, car: String)

        /** Over, for [reason]. [refused]: the head unit wouldn't have the phone's certificate. [stranger]: the head unit's isn't one the owner trusts. */
        fun onEnded(session: CarSession, reason: String, error: Throwable?, refused: CertificateRefusal?, stranger: PinRefusal?)
    }

    private val main = Handler(Looper.getMainLooper())
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val aap = AapSession(
        transport, identity,
        PhoneDescription("${Build.MANUFACTURER} ${Build.MODEL}", "Android", icon(32), icon(64), icon(128), instanceId),
        this, SessionAapLog,
        // echoHeadUnitVersion: wireless adapters need it.
        SessionOptions(
            sendPings = wireless, pins = trustedAs?.let { PinnedHeadUnits(context) }, peerKey = trustedAs,
            // The first car on a cable is the owner's: Android has just asked them whether this app may have it. Another one is asked about.
            trustOnFirstUse = true,
            clockNanos = SystemClock::elapsedRealtimeNanos, echoHeadUnitVersion = wireless,
        ),
    )

    /** The session is over (main thread): what was posted before that mustn't start anything. */
    private var closed = false

    /** What state the protocol was in when it ended. */
    val closedDuring: AapSession.State get() = aap.closedDuring

    fun start() {
        // The head unit is waiting for an answer: the protocol before anything else.
        aap.start()
        scope.launch { Privileged.changes.collect { startAudio() } }
        audio.addOnModeChangedListener(context.mainExecutor, callWatch)
    }

    fun stop() = aap.stop()

    // --- what the car has

    /** Its maker and model, by its own account. */
    @Volatile private var car = ""
    private var video: VideoChannel? = null
    private var playback: MediaPlaybackChannel? = null
    private var bluetooth: BluetoothChannel? = null
    @Volatile private var mic: MicrophoneChannel? = null

    override fun onServiceDiscovery(session: AapSession, response: ServiceDiscoveryResponse): List<ServiceChannel> {
        car = AapSession.describe(response).substringBefore(" [").ifBlank { response.displayName }
        val channels = mutableListOf<ServiceChannel>()
        val inputs = mutableListOf<Service>()
        var display = 0
        for (s in response.channelsList) {
            when {
                s.hasMediaSinkService() && s.mediaSinkService.videoConfigsCount > 0 ->
                    // The car's main screen, not one among the instruments.
                    if (s.mediaSinkService.displayType.number == 0 && video == null) {
                        display = s.mediaSinkService.displayId
                        video = VideoChannel(s, videoListener, H264).also { channels += it }
                    }
                s.hasMediaSinkService() ->
                    if (s.mediaSinkService.audioType in STREAMS && channels.none { it is AudioChannel && it.streamType == s.mediaSinkService.audioType }) {
                        channels += AudioChannel(s, audioListener)
                    }
                s.hasMediaSourceService() -> mic = MicrophoneChannel(s, micListener).also { channels += it }
                s.hasInputSourceService() -> inputs += s
                s.hasSensorSourceService() -> channels += SensorChannel(s, sensorListener)
                s.hasMediaPlaybackService() -> playback = MediaPlaybackChannel(s).also { channels += it }
                // It is only told the phone's address once there is Shizuku to ask: see callsThroughCar.
                s.hasBluetoothService() -> bluetooth = BluetoothChannel(s, null, bluetoothListener).also { channels += it }
            }
        }
        // A car with several screens lists an input for each, some of them empty.
        fun touches(s: Service) = s.inputSourceService.touchscreenList.any { it.width > 0 && !it.isSecondary }
        (inputs.firstOrNull { it.inputSourceService.displayId == display && touches(it) } ?: inputs.firstOrNull(::touches) ?: inputs.firstOrNull())?.let { s ->
            channels += InputChannel(s, inputListener).also { ch -> ch.touchScreen?.let { panel = it.width to it.height } }
        }
        DiagLog.add("$car has: " + channels.joinToString { it.name })
        main.post { if (!closed) listener.onConnected(this, car) }
        return channels
    }

    override fun onRunning(session: AapSession) {
        main.post {
            if (closed) return@post
            scope.launch { front.playing.collect(::tellPlaying) }
            scope.launch { callsThroughCar() }
        }
    }

    // --- phone calls, which go by the car's own Bluetooth

    private val bluetoothListener = object : BluetoothChannel.Listener {
        override fun onPairingResponse(alreadyPaired: Boolean, ok: Boolean) = DiagLog.add("calls: the car ${if (!ok) "won't pair" else if (alreadyPaired) "knows this phone" else "is ready to pair"}")
    }

    /** Null for a car that says nothing of a Bluetooth of its own, or that says, in the place of an address, to leave it alone. */
    private val handsFree by lazy { bluetooth?.let { BluetoothChannel.canonicalAddress(it.carAddress) }?.takeIf(BluetoothAdapter::checkBluetoothAddress)?.let { HandsFree(context, it) } }

    override suspend fun callsThroughCar(): Boolean {
        val handsFree = handsFree ?: return false.also { DiagLog.add("calls: the car names no Bluetooth to go through") }
        if (!isAnnounced) {
            try {
                bluetooth!!.requestPairing(handsFree.phoneAddress())
                isAnnounced = true
            } catch (e: IllegalStateException) {
                DiagLog.add("calls: the car isn't told which phone this is: ${e.message}")
            }
        }
        return handsFree.ready()
    }

    private var isAnnounced = false

    // --- the picture

    @Volatile private var encoder: VideoEncoder? = null
    @Volatile private var display: ProjectionDisplay? = null
    @Volatile private var touch: TouchMapper? = null
    @Volatile private var panel: Pair<Int, Int>? = null
    private var config: VideoConfiguration? = null

    /** An encoder that fails again and again ends the session, instead of starting for ever. */
    private val encoderRestarts = RestartLimiter(3, 10_000)
    private val videoWatch = VideoWatch()

    private val videoListener = object : VideoChannel.Listener {
        override fun chooseConfiguration(configs: List<VideoConfiguration>, preferred: List<Int>): Int =
            configs.indices.filter { (preferred.isEmpty() || it in preferred) && codec(configs[it]) == H264 }.maxByOrNull { i ->
                val (w, h) = resolution(configs[i].codecResolution)
                // The sharpest up to 1080 lines, and of those the calmest: next to nothing moves.
                (if (minOf(w, h) <= 1080) 1_000_000 else 0) + minOf(w, h) * 10 + (if (configs[i].frameRate == VideoFrameRateType.VIDEO_FPS_60) 0 else 1)
            } ?: throw IllegalStateException("The car takes no H.264 video: ${configs.map { it.videoCodecType }}")

        override fun onVideoStart(index: Int, config: VideoConfiguration) {
            main.post {
                if (closed) return@post
                startPicture(config)
                videoWatch.onVideoStart()
                main.postDelayed(focusCheck, videoWatch.focusRetryMs)
            }
        }

        override fun onVideoFocus(projected: Boolean) {
            DiagLog.add("the car shows ${if (projected) "this" else "its own screen"}")
            main.post {
                encoder?.setSuspended(!projected)
                videoWatch.frameAt(SystemClock.elapsedRealtime())
                if (projected) onKeyFrameNeeded()
            }
            if (projected) main.post { if (!closed && display != null) front.seen() }
        }

        override fun onVideoFocusMessage(mode: VideoFocusMode, asked: Boolean) = Unit

        override fun onKeyFrameNeeded() {
            encoder?.requestKeyFrame()
            main.post { display?.invalidate() }
        }

        override fun onUiConfig(config: UiConfig, applied: () -> Unit) {
            main.post {
                val now = this@CarSession.config
                if (closed || now == null) return@post
                this@CarSession.config = now.toBuilder().setUiConfig(config).build().also(::layOut)
                display?.invalidate()
                applied()
            }
        }
    }

    private fun startPicture(config: VideoConfiguration) {
        stopPicture()
        this.config = config
        val channel = video!!
        val (width, height) = resolution(config.codecResolution)
        val fps = if (config.frameRate == VideoFrameRateType.VIDEO_FPS_60) 60 else 30
        lateinit var made: VideoEncoder
        made = VideoEncoder(width, height, fps, VideoCodecKind.H264, sink = object : VideoEncoder.Sink {
            private val pace = BitrateController(VideoEncoder.defaultBitrate(width, height, fps)) { made.setBitrate(it) }

            override fun onCodecConfig(data: ByteArray, offset: Int, length: Int) = channel.sendCodecConfig(data, offset, length)

            override fun onFrame(data: ByteArray, offset: Int, length: Int, ptsUs: Long, keyFrame: Boolean) {
                videoWatch.frameAt(SystemClock.elapsedRealtime())
                channel.sendFrame(data, offset, length, ptsUs, keyFrame) { made.recycle(it) }
                pace.onFrame(channel)
            }

            override fun onError(e: Exception) {
                Log.e(TAG, "The encoder failed", e)
                main.post {
                    if (closed || encoder !== made) return@post
                    if (encoderRestarts.allow()) startPicture(this@CarSession.config!!) else end("The phone can't encode the picture: ${e.message}")
                }
            }
        })
        made.start()
        encoder = made
        val dpi = density(config.density)
        DiagLog.add("picture: ${width}x$height at $fps, $dpi dpi (the car says ${config.density})")
        display = ProjectionDisplay(context, width, height, dpi, stretch(config), made.inputSurface) { window, wide -> front.show(window, wide, this) }
        layOut(config)
        display!!.show()
        videoWatch.frameAt(SystemClock.elapsedRealtime())
        main.postDelayed(stallCheck, videoWatch.stallCheckMs)
        main.postDelayed(pictureReport, REPORT_MS)
    }

    /** How many times as wide as they are high the car's pixels are. A car can say so, but the maker's own measurements come first. */
    private fun stretch(config: VideoConfiguration): Float {
        val said = config.pixelAspectRatioE4 / 10_000f
        val known = PIXELS.entries.firstOrNull { it.key in car }?.value ?: said.takeIf { it > 0 } ?: 1f
        DiagLog.add("picture: pixels ${"%.3f".format(known)} times as wide as high (the car says ${if (said > 0) "%.3f".format(said) else "nothing"})")
        return known
    }

    private fun stopPicture() {
        main.removeCallbacks(stallCheck)
        main.removeCallbacks(pictureReport)
        display?.let {
            it.release()
            front.hide()
        }
        display = null
        encoder?.stop()
        encoder = null
    }

    private fun layOut(config: VideoConfiguration) {
        val (width, height) = resolution(config.codecResolution)
        val layout = ProjectionLayout.of(config, width, height)
        // What the car hides of the picture, by its own account.
        DiagLog.add("picture: kept clear of${layout.describe().ifEmpty { " nothing" }}")
        display?.layOut(layout)
        val largest = video!!.configs.map { resolution(it.codecResolution) }.maxBy { (w, h) -> w * h }
        touch = TouchMapper(panel?.first ?: 0, panel?.second ?: 0, layout, largest.first, largest.second)
    }

    /** Some encoders stop when nothing moves, and a car that gets no frames goes black: then it is drawn again. */
    private val stallCheck = object : Runnable {
        override fun run() {
            if (closed || display == null) return
            if (videoWatch.onStallTick(SystemClock.elapsedRealtime(), video!!.focused) is VideoWatch.StallAction.Redraw) display!!.invalidate()
            main.postDelayed(this, videoWatch.stallCheckMs)
        }
    }

    /** How well the car keeps up, for the log: on the owner's second drive it didn't, and nothing said so. */
    private val pictureReport = object : Runnable {
        override fun run() {
            if (closed || display == null) return
            DiagLog.add("picture: ${video!!.report()}")
            main.postDelayed(this, REPORT_MS)
        }
    }

    /** With an adapter in between, the car can miss the request to be shown: it is asked again until it has answered. */
    private val focusCheck = object : Runnable {
        override fun run() {
            if (closed) return
            when (val next = videoWatch.onFocusTick(video!!.focusHeard)) {
                is VideoWatch.FocusAction.None -> Unit
                is VideoWatch.FocusAction.AskFocus -> {
                    DiagLog.add(next.line)
                    video!!.requestProjectedFocus()
                    main.postDelayed(this, videoWatch.focusRetryMs)
                }
                is VideoWatch.FocusAction.GaveUp -> DiagLog.add(next.line(startedAnyway = false))
            }
        }
    }

    private fun end(why: String) {
        DiagLog.add(why)
        aap.stop()
    }

    // --- touches and buttons

    private val inputListener = object : InputChannel.Listener {
        override fun onInput(report: InputReport) {
            if (report.hasTouchEvent()) touch?.map(report.touchEvent)?.let { display?.dispatchTouch(it) }
            if (report.hasKeyEvent()) for (key in report.keyEvent.keysList) main.post { if (!closed) onKey(key.keycode, key.down) }
        }
    }

    /** As it is let go: the car's own long press comes as one of these too. */
    private fun onKey(code: Int, down: Boolean) {
        if (down) return
        DiagLog.add("button: ${KeyEvent.keyCodeToString(code)}")
        // Some head units send "play" by themselves while they connect.
        if (display == null) return
        when (code) {
            KeyEvent.KEYCODE_SEARCH, KeyEvent.KEYCODE_VOICE_ASSIST, KeyEvent.KEYCODE_ASSIST -> front.voiceButton()
            KeyEvent.KEYCODE_ENDCALL -> front.endCallButton()
            KeyEvent.KEYCODE_CALL -> front.takeCallButton()
            KeyEvent.KEYCODE_HOME -> front.homeButton()
            KeyEvent.KEYCODE_BACK -> front.backButton()
            KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_HEADSETHOOK -> front.media(MediaButton.TOGGLE)
            KeyEvent.KEYCODE_MEDIA_PLAY -> front.media(MediaButton.PLAY)
            KeyEvent.KEYCODE_MEDIA_PAUSE, KeyEvent.KEYCODE_MEDIA_STOP -> front.media(MediaButton.PAUSE)
            KeyEvent.KEYCODE_MEDIA_NEXT -> front.media(MediaButton.NEXT)
            KeyEvent.KEYCODE_MEDIA_PREVIOUS -> front.media(MediaButton.PREVIOUS)
        }
    }

    private val sensorListener = object : SensorChannel.Listener {
        override fun onSensors(batch: SensorBatch) {
            batch.nightModeDataList.lastOrNull()?.let { main.post { if (!closed) front.night(it.nightMode) } }
        }
    }

    // --- the microphone

    private val micRouter = MicRouter({ mic }, { active -> if (aap.state == AapSession.State.RUNNING) aap.voiceSession(active) })
    private val micListener = object : MicrophoneChannel.Listener {
        override fun onMicData(data: ByteArray, offset: Int, length: Int, timestampUs: Long) = micRouter.onCarMic(data, offset, length)
        override fun onMicOpened(ok: Boolean) = micRouter.onCarMicOpened(ok)
    }

    override fun openMicrophone(sink: (ByteArray, Int, Int) -> Unit, onStopped: () -> Unit): MicHandle? = micRouter.open(sink, onStopped)

    // --- the phone's sound: music and voices apart, each to its own channel, by the audio policy Shizuku registers

    /** The channels the car has set up (main thread). */
    private val ready = HashMap<AudioStreamType, AudioChannel>()
    private val outs = HashMap<AudioStreamType, CarAudioOut>()
    private val restarts = HashMap<AudioStreamType, CaptureRestartLimiter>()
    private val voices = CompletableDeferred<Unit>()

    override suspend fun voicesAreHeard() = voices.await()

    private val focus = CarAudioFocus({ type, priority -> aap.requestAudioFocus(type, priority) }, object : CarAudioFocus.Scheduler {
        override fun at(timeMs: Long, task: Runnable) {
            main.postAtTime(task, timeMs)
        }

        override fun cancel(task: Runnable) = main.removeCallbacks(task)
    }, SystemClock::uptimeMillis)

    private val audioListener = object : AudioChannel.Listener {
        override fun onAudioReady(channel: AudioChannel, config: AudioConfiguration) {
            main.post {
                ready[channel.streamType] = channel
                startAudio()
            }
        }

        override fun onUnderflow(channel: AudioChannel) {
            main.post { outs[channel.streamType]?.onUnderflow() }
        }
    }

    /** Starts what isn't running yet and can. */
    private fun startAudio() {
        if (closed || !Privileged.now()) return
        for ((type, channel) in ready) if (type !in outs && !(type == AudioStreamType.AUDIO_STREAM_MEDIA && isInCall)) startAudio(type, channel)
    }

    private val audio = context.getSystemService(AudioManager::class.java)
    private var isInCall = audio.mode in CALLS

    /**
     * Music is let go of during a phone call. Nothing plays then, and Android's own ringing tone, in a call over Bluetooth, is of no kind at all, as some
     * music is: it would go to the car as music, which the car doesn't play in a call, and the driver would hear nothing until somebody answered.
     */
    private val callWatch = AudioManager.OnModeChangedListener { mode ->
        val before = isInCall
        isInCall = mode in CALLS
        if (closed || isInCall == before) return@OnModeChangedListener
        if (isInCall) outs.remove(AudioStreamType.AUDIO_STREAM_MEDIA)?.stop() else startAudio()
    }

    private fun startAudio(type: AudioStreamType, channel: AudioChannel) {
        val config = checkNotNull(channel.config) { "The car's $type channel is ready without a format" }
        val guidance = type == AudioStreamType.AUDIO_STREAM_GUIDANCE
        // Full volume, as Android Auto does it: how loud is up to the car.
        val source = PolicySource(context, if (guidance) GUIDANCE_USAGES else MEDIA_USAGES, config.samplingRate, config.numberOfChannels, AudioPolicyCapture.VOLUME_FULL)
        lateinit var out: CarAudioOut
        out = CarAudioOut(
            source, AudioChannelSink(channel), if (guidance) focus.guidance else focus.media,
            StartSilence.configured(wireless, guidance, aap.headUnitVersion?.first, null, null),
            holdThroughStalls = wireless,
            silenceMs = if (guidance) VOICE_SILENCE_MS else CarAudioOut.SILENCE_MS,
            onFailed = { how -> main.post { if (outs.remove(type, out)) soundEnded(type, "$how, ${source.failure}") } },
            onStarted = { if (guidance) voices.complete(Unit) },
        )
        outs[type] = out
        out.start()
    }

    private fun soundEnded(type: AudioStreamType, why: String) {
        if (closed) return
        val limiter = restarts.getOrPut(type) { CaptureRestartLimiter(SystemClock::elapsedRealtime) }
        val next = limiter.next()
        DiagLog.add("sound ($type) stopped: $why. ${if (next == null) "It keeps stopping, so it stays off" else "Again in ${next.delayMs} ms"}")
        if (next == null) return
        limiter.record()
        main.postDelayed(::startAudio, next.delayMs)
    }

    /** The car took the sound away from music that was playing, and will give it back. */
    private var pausedByCar = false
    @Volatile private var isPlaying = false

    override fun onAudioFocus(session: AapSession, notification: AudioFocusNotification) {
        focus.onCarFocus(notification, mediaOnGainTransient = false)
        val state = notification.focusState
        main.post {
            if (closed) return@post
            when (state) {
                // Radio, a call: only what the car does by itself, not its answer to a request.
                AudioFocusStateType.AUDIO_FOCUS_STATE_LOSS, AudioFocusStateType.AUDIO_FOCUS_STATE_LOSS_TRANSIENT, AudioFocusStateType.AUDIO_FOCUS_STATE_GAIN_TRANSIENT_GUIDANCE_ONLY ->
                    if (notification.unsolicited && isPlaying) {
                        pausedByCar = state != AudioFocusStateType.AUDIO_FOCUS_STATE_LOSS
                        front.media(MediaButton.PAUSE)
                    }
                AudioFocusStateType.AUDIO_FOCUS_STATE_GAIN, AudioFocusStateType.AUDIO_FOCUS_STATE_GAIN_MEDIA_ONLY ->
                    if (pausedByCar) {
                        pausedByCar = false
                        front.media(MediaButton.PLAY)
                    }
                else -> Unit
            }
        }
    }

    private fun tellPlaying(now: Playing?) {
        isPlaying = now?.isPlaying == true
        val channel = playback ?: return
        if (now == null) return
        // What isn't known is left out: the car then shows its own word for it instead of nothing.
        channel.metadata(MediaPlaybackMetadata.newBuilder().apply {
            song = now.title
            if (now.artist.isNotEmpty()) artist = now.artist
            now.durationMs?.let { durationSeconds = (it / 1000).toInt() }
        }.build())
        channel.status(MediaPlaybackStatus.newBuilder()
            .setState(if (now.isPlaying) MediaPlaybackStatus.State.PLAYING else MediaPlaybackStatus.State.PAUSED)
            .setMediaSource(now.app).setPlaybackSeconds((now.positionMs / 1000).toInt()).build())
    }

    // --- the end

    override fun onClosed(session: AapSession, reason: String, error: Throwable?) {
        val (refused, stranger) = session.certificateRefusal to session.pinRefusal
        main.post {
            closed = true
            audio.removeOnModeChangedListener(callWatch)
            // Or it would go on out of the phone's own speaker.
            if (isPlaying && AudioStreamType.AUDIO_STREAM_MEDIA in outs) front.media(MediaButton.PAUSE)
            scope.cancel()
            main.removeCallbacks(focusCheck)
            focus.close()
            micRouter.shutdown()
            outs.values.forEach { it.stop() }
            outs.clear()
            stopPicture()
            listener.onEnded(this, reason, error, refused, stranger)
        }
    }

    private fun icon(size: Int): ByteArray {
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        context.packageManager.getApplicationIcon(context.packageName).run {
            setBounds(0, 0, size, size)
            draw(Canvas(bitmap))
        }
        return ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
    }

    internal companion object {
        private const val TAG = "CarSession"
        private const val REPORT_MS = 30_000L

        /** From the manual of the owner's: 152.4 by 80.208 mm, for 800 by 480. */
        private val PIXELS = mapOf("DMH-Z5350BT" to (152.4f / 800) / (80.208f / 480))
        private val CALLS = setOf(AudioManager.MODE_IN_CALL, AudioManager.MODE_IN_COMMUNICATION)
        private val H264 = MediaCodecType.MEDIA_CODEC_VIDEO_H264_BP
        private val STREAMS = setOf(AudioStreamType.AUDIO_STREAM_MEDIA, AudioStreamType.AUDIO_STREAM_GUIDANCE)

        /** A car that doesn't say means H.264. */
        private fun codec(config: VideoConfiguration) = if (config.hasVideoCodecType()) config.videoCodecType else H264

        /**
         * The same Pioneer says 160 one day and 170 another. Close to 160 it is 160: then the page's pixels are the
         * screen's, and the letters are sharp.
         */
        fun density(said: Int) = if (said in 140..185) 160 else if (said > 0) said else 160

        fun resolution(r: VideoCodecResolutionType): Pair<Int, Int> = when (r) {
            VideoCodecResolutionType.VIDEO_800x480 -> 800 to 480
            VideoCodecResolutionType.VIDEO_1280x720 -> 1280 to 720
            VideoCodecResolutionType.VIDEO_1920x1080 -> 1920 to 1080
            VideoCodecResolutionType.VIDEO_2560x1440 -> 2560 to 1440
            VideoCodecResolutionType.VIDEO_3840x2160 -> 3840 to 2160
            VideoCodecResolutionType.VIDEO_720x1280 -> 720 to 1280
            VideoCodecResolutionType.VIDEO_1080x1920 -> 1080 to 1920
            VideoCodecResolutionType.VIDEO_1440x2560 -> 1440 to 2560
            VideoCodecResolutionType.VIDEO_2160x3840 -> 2160 to 3840
        }
    }
}
