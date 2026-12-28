package net.prototux.aare.service

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.hardware.usb.UsbAccessory
import android.hardware.usb.UsbManager
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import net.prototux.aare.DiagAapLog
import net.prototux.aare.DiagLog
import net.prototux.aare.PinnedHeadUnits
import net.prototux.aare.R
import net.prototux.aare.aap.AapSession
import net.prototux.aare.aap.CertificateRefusal
import net.prototux.aare.aap.PinRefusal
import net.prototux.aare.aap.Transport
import net.prototux.aare.aap.wireless.WirelessBootstrap
import net.prototux.aare.aap.wireless.WirelessHandshake
import net.prototux.aare.car.HasCarFront
import net.prototux.aare.car.CarSession
import net.prototux.aare.cert.CarCertificate
import net.prototux.aare.transport.AdbHeadUnit
import net.prototux.aare.transport.UsbAccessoryTransport
import net.prototux.aare.transport.UsbPeerKey
import net.prototux.aare.transport.wireless.WirelessConnector
import net.prototux.aare.transport.wireless.WirelessRetry
import java.io.IOException
import java.util.UUID

/**
 * Keeps the connection to the car: at most one [CarSession], and the ways one begins. Runs only while there is one, or one is on its way.
 * Cut down from AARE's service of the same name. Main thread.
 */
class ProjectionService : Service() {
    private val main = Handler(Looper.getMainLooper())
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var session: CarSession? = null
    private var isWireless = false

    /** Dialling the car over Bluetooth, for as long as it takes: the first time, or again after the link dropped. */
    private var dialling: Job? = null

    /** The car of the wireless session, or the one being dialled. */
    private var carAddress: String? = null

    /** Until when that car is called (elapsedRealtime). */
    private var callUntil = 0L
    private var testCar: AdbHeadUnit? = null
    private lateinit var awake: PowerManager.WakeLock

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "shotgun:car")
        getSystemService(NotificationManager::class.java).run {
            createNotificationChannel(NotificationChannel(CHANNEL, getString(R.string.car_channel), NotificationManager.IMPORTANCE_LOW))
            // Of its own, because it has to be seen: otherwise nothing happens, and nothing says why.
            createNotificationChannel(NotificationChannel(TROUBLES, getString(R.string.car_trouble_channel), NotificationManager.IMPORTANCE_HIGH))
        }
        startForeground(ONGOING, ongoing(getString(R.string.car_connecting)), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Null when Android starts it again by itself, which START_NOT_STICKY keeps it from.
        when (intent!!.action) {
            // Calling the car makes its Bluetooth come up too, which arrives here like a call of its own.
            WIRELESS -> if (session == null && dialling == null) {
                callUntil = SystemClock.elapsedRealtime() + WirelessRetry.PERSIST_MS
                dial(intent.getStringExtra(ADDRESS)!!, hadLink = false)
            }
            USB -> plugged(intent.getParcelableExtra(UsbManager.EXTRA_ACCESSORY, UsbAccessory::class.java)!!)
            TEST -> awaitTestCar()
            STOP -> stop()
        }
        stopIfIdle()
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        testCar?.close()
        scope.cancel()
        if (awake.isHeld) awake.release()
        super.onDestroy()
    }

    private fun stop() {
        dialling?.cancel()
        dialling = null
        testCar?.close()
        testCar = null
        // It ends the session properly, and what is left follows from that.
        session?.stop()
    }

    private fun stopIfIdle() {
        if (session == null && dialling == null && testCar == null) stopSelf()
    }

    // --- ways to begin

    /** Over Bluetooth the car says which Wi-Fi is its own, and the rest goes over that. Again and again, by the rules of [WirelessRetry]. */
    @SuppressLint("MissingPermission")
    private fun dial(address: String, hadLink: Boolean) {
        carAddress = address
        val adapter = getSystemService(BluetoothManager::class.java).adapter
        val device = adapter.getRemoteDevice(address)
        val connector = WirelessConnector(this, DiagAapLog, WirelessConnector.Options(
            bootstrap = WirelessBootstrap.Options(firstMessageTimeoutMs = WirelessRetry.FIRST_MESSAGE_MS, deviceSerial = instanceId(this), instanceId = instanceId(this),
                deviceName = adapter.name, handshake = WirelessHandshake.ADAPTER)))
        val missing = connector.missingPermissions()
        if (missing.isNotEmpty()) return failed("The car can't connect: Shotgun isn't allowed ${missing.joinToString { it.substringAfterLast('.') }}")
        DiagLog.add("wireless: connecting to $address${if (hadLink) ", whose link dropped" else ""}")
        dialling = scope.launch {
            if (hadLink) delay(WirelessRetry.AGAIN_MS)
            while (true) {
                val error = try {
                    val transport = connector.connect(device)
                    dialling = null
                    begin(transport, wireless = true, trustedAs = null)
                    return@launch
                } catch (e: IOException) {
                    e
                }
                val next = WirelessRetry.next(error, hadLink, isOver = SystemClock.elapsedRealtime() > callUntil)
                DiagLog.add("wireless: ${error.message} -> $next")
                when (next) {
                    WirelessRetry.Step.NOW -> continue
                    WirelessRetry.Step.SOON -> {
                        delay(WirelessRetry.AGAIN_MS)
                        continue
                    }
                    WirelessRetry.Step.GONE -> Unit
                    WirelessRetry.Step.FAILED -> failed(error.message ?: error.toString())
                    WirelessRetry.Step.VPN -> failed(getString(R.string.car_vpn))
                }
                dialling = null
                stopIfIdle()
                return@launch
            }
        }
    }

    private fun plugged(accessory: UsbAccessory) {
        if (session != null) return
        val transport = try {
            UsbAccessoryTransport(getSystemService(UsbManager::class.java), accessory)
        } catch (e: IOException) {
            return failed("The car's cable can't be opened: ${e.message}")
        }
        // The cable it is, then.
        dialling?.cancel()
        dialling = null
        begin(transport, wireless = false, trustedAs = UsbPeerKey.of(accessory.manufacturer, accessory.model, accessory.serial))
    }

    private fun awaitTestCar() {
        if (session != null || testCar != null) return
        testCar = AdbHeadUnit { transport -> main.post { begin(transport, wireless = false, trustedAs = null) } }
        main.postDelayed({
            if (session == null) {
                testCar?.close()
                testCar = null
                stopIfIdle()
            }
        }, TEST_MS)
    }

    // --- the session

    private fun begin(transport: Transport, wireless: Boolean, trustedAs: String?) {
        testCar = null
        if (session != null) return transport.close()
        val certificate = CarCertificate.keptOrNull(this)
        if (certificate == null) {
            transport.close()
            failed(getString(R.string.car_no_certificate))
            return stopIfIdle()
        }
        DiagLog.add("connecting ${transport.name}, with a certificate good until ${certificate.certificate.notAfter}")
        awake.acquire()
        isWireless = wireless
        session = CarSession(this, transport, certificate, instanceId(this), (application as HasCarFront).carFront, wireless, trustedAs, listener).also { it.start() }
    }

    private val listener = object : CarSession.Listener {
        override fun onConnected(session: CarSession, car: String) {
            DiagLog.add("connected to $car")
            now.value = State(car, null)
            getSystemService(NotificationManager::class.java).run {
                notify(ONGOING, ongoing(getString(R.string.car_connected, car)))
                cancel(TROUBLE)
            }
        }

        override fun onEnded(session: CarSession, reason: String, error: Throwable?, refused: CertificateRefusal?, stranger: PinRefusal?) {
            this@ProjectionService.session = null
            awake.release()
            DiagLog.add("disconnected: $reason")
            now.value = State(null, null)
            when {
                stranger != null -> askToTrust(stranger)
                refused != null -> failed(getString(R.string.car_refused))
                // Neither side said goodbye. A cable that comes loose is plugged in again, or it isn't.
                isWireless && error != null -> {
                    // One that never gets as far as the screen isn't called for ever.
                    if (session.closedDuring == AapSession.State.RUNNING) callUntil = SystemClock.elapsedRealtime() + WirelessRetry.PERSIST_MS
                    dial(carAddress!!, hadLink = true)
                }
            }
            stopIfIdle()
        }
    }

    // --- what the owner hears of it

    private fun failed(why: String) {
        DiagLog.add(why)
        now.value = State(null, why)
        tell(getString(R.string.car_trouble), why, null)
    }

    private fun askToTrust(stranger: PinRefusal) {
        val trust = Intent(this, TrustReceiver::class.java).putExtra(TrustReceiver.EXTRA_PEER_KEY, stranger.peerKey).putExtra(TrustReceiver.EXTRA_SHA256, stranger.fingerprint)
        val action = Notification.Action.Builder(null, getString(R.string.car_trust), PendingIntent.getBroadcast(this, 0, trust, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)).build()
        tell(getString(R.string.car_stranger), getString(R.string.car_stranger_why, stranger.fingerprint.take(16)), action)
    }

    private fun tell(title: String, text: String, action: Notification.Action?) {
        val notification = Notification.Builder(this, TROUBLES).setSmallIcon(R.drawable.ic_car).setContentTitle(title).setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text)).setAutoCancel(true)
        action?.let(notification::addAction)
        getSystemService(NotificationManager::class.java).notify(TROUBLE, notification.build())
    }

    private fun ongoing(text: String): Notification {
        val stop = PendingIntent.getService(this, 1, Intent(this, ProjectionService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_car).setContentTitle(text).setOngoing(true)
            .addAction(Notification.Action.Builder(null, getString(R.string.car_disconnect), stop).build()).build()
    }

    /** [car] is connected; or none is, because of [trouble] if there was any. */
    data class State(val car: String?, val trouble: String?)

    companion object {
        private const val CHANNEL = "car"
        private const val TROUBLES = "car_trouble"
        private const val ONGOING = 101
        internal const val TROUBLE = 102
        private const val WIRELESS = "net.prototux.aare.WIRELESS"
        private const val USB = "net.prototux.aare.USB"
        private const val STOP = "net.prototux.aare.STOP"

        /** `adb shell am start-foreground-service -n com.espotek.shotgun/net.prototux.aare.service.ProjectionService -a net.prototux.aare.TEST` */
        private const val TEST = "net.prototux.aare.TEST"
        private const val TEST_MS = 60_000L
        private const val ADDRESS = "address"

        private val now = MutableStateFlow(State(null, null))
        val state = now.asStateFlow()

        /** The paired car at [address] is there, and does Android Auto over Wi-Fi. */
        fun startWireless(context: Context, address: String) =
            context.startForegroundService(Intent(context, ProjectionService::class.java).setAction(WIRELESS).putExtra(ADDRESS, address)).let {}

        fun startUsb(context: Context, accessory: UsbAccessory) =
            context.startForegroundService(Intent(context, ProjectionService::class.java).setAction(USB).putExtra(UsbManager.EXTRA_ACCESSORY, accessory)).let {}

        fun trust(context: Context, peerKey: String, sha256: String) {
            PinnedHeadUnits(context).add(peerKey, sha256)
            context.getSystemService(NotificationManager::class.java).cancel(TROUBLE)
        }

        /** Tells one phone from another: cars remember it. */
        private fun instanceId(context: Context): String {
            val kept = context.getSharedPreferences("car", Context.MODE_PRIVATE)
            return kept.getString("instance_id", null) ?: UUID.randomUUID().toString().also { kept.edit().putString("instance_id", it).apply() }
        }
    }
}
