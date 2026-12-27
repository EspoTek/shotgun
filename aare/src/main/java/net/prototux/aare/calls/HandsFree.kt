package net.prototux.aare.calls

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothHeadset
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.AttributionSource
import android.content.Context
import android.content.ContextWrapper
import android.os.Process
import android.os.RemoteException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import net.prototux.aare.DiagLog
import net.prototux.aare.privileged.HelperBinding
import net.prototux.aare.privileged.HelperLease
import net.prototux.aare.privileged.HiddenApi
import net.prototux.aare.privileged.Privileged
import net.prototux.aare.privileged.ShizukuHelper
import net.prototux.aare.privileged.runFixed
import kotlin.system.exitProcess

/**
 * The car's own hands-free Bluetooth, which is what carries a phone call in Android Auto: its protocol has no channel for one. The car says at which address
 * it is, and leaves it to the phone to connect. Without that, a call is on the phone's earpiece.
 */
@SuppressLint("MissingPermission") // The car can't have been connected without BLUETOOTH_CONNECT; one on a cable is looked at first.
class HandsFree(private val context: Context, private val address: String) {

    private suspend fun <T> helper(use: (IHandsFree) -> T): T = withContext(Dispatchers.IO) {
        val service = lease.acquire(context) ?: throw IllegalStateException("Shizuku is off")
        try {
            use(service)
        } catch (e: RemoteException) {
            throw IllegalStateException("Shizuku stopped", e)
        } finally {
            lease.release(service)
        }
    }

    /** The phone's own address, by which the car knows it. */
    suspend fun phoneAddress(): String = helper { it.phoneAddress() }

    /** Sees to it that calls go through the car. False when they can't, which the log says more about. */
    suspend fun ready(): Boolean = try {
        val headset = headset()
        try {
            val device = adapter().getRemoteDevice(address)
            fun isThere() = headset.getConnectionState(device) == BluetoothProfile.STATE_CONNECTED
            if (!isThere()) {
                check(device.bondState == BluetoothDevice.BOND_BONDED) { "the phone isn't paired with it" }
                helper { it.connect(address) }
                withTimeoutOrNull(CONNECT_MS) { while (!isThere()) delay(100) } ?: throw IllegalStateException("it didn't answer in ${CONNECT_MS / 1000} s")
                DiagLog.add("calls: connected to the car's Bluetooth")
            }
            // An adapter for the wireless connection counts as hands-free as well, and has no speaker.
            helper { it.prefer(address) }
        } finally {
            adapter().closeProfileProxy(BluetoothProfile.HEADSET, headset)
        }
        true
    } catch (e: IllegalStateException) {
        DiagLog.add("calls: not through the car: ${e.message}")
        false
    }

    private fun adapter(): BluetoothAdapter = context.getSystemService(BluetoothManager::class.java).adapter

    private suspend fun headset(): BluetoothHeadset {
        check(adapter().isEnabled) { "Bluetooth is off" }
        val there = CompletableDeferred<BluetoothHeadset>()
        val asked = adapter().getProfileProxy(context, object : BluetoothProfile.ServiceListener {
            override fun onServiceConnected(profile: Int, proxy: BluetoothProfile) {
                there.complete(proxy as BluetoothHeadset)
            }

            override fun onServiceDisconnected(profile: Int) = Unit
        }, BluetoothProfile.HEADSET)
        check(asked) { "Android wouldn't say what is connected" }
        return withTimeoutOrNull(PROXY_MS) { there.await() } ?: throw IllegalStateException("Android didn't say what is connected")
    }

    private companion object {
        const val CONNECT_MS = 8_000L
        const val PROXY_MS = 3_000L

        val lease = HelperLease<Context, IHandsFree>(
            newBinding = { context -> HelperBinding(ShizukuHelper(ShizukuHelper.args(context, HandsFreeService::class.java, "handsfree"), IHandsFree.Stub::asInterface, remove = true)) {} },
            timeoutMs = 8_000,
            available = { Privileged.now() },
            onFailed = { DiagLog.add("calls: the helper didn't start") },
        )
    }
}

/** Runs as the shell, not as this app. */
@SuppressLint("PrivateApi", "MissingPermission", "SoonBlockedPrivateApi")
class HandsFreeService(context: Context) : IHandsFree.Stub() {

    /** Android looks at who asks by this. */
    private val shell = object : ContextWrapper(context) {
        override fun getPackageName() = SHELL
        override fun getOpPackageName() = SHELL
        override fun getAttributionSource() = AttributionSource.Builder(Process.myUid()).setPackageName(SHELL).build()
        override fun getApplicationContext() = this
    }

    private val adapter: BluetoothAdapter by lazy {
        HiddenApi.exempt("Landroid/bluetooth/", "Landroid/app/ActivityThread;")
        // Bluetooth is a part of Android that is updated by itself, and a process has to be told of those. An app's is; one of Shizuku's isn't.
        Class.forName("android.app.ActivityThread").getDeclaredMethod("initializeMainlineModules").apply { isAccessible = true }.invoke(null)
        BluetoothManager::class.java.getDeclaredConstructor(Context::class.java).apply { isAccessible = true }.newInstance(shell).adapter
    }

    override fun phoneAddress(): String {
        val asked = runFixed(listOf("/system/bin/settings", "get", "secure", "bluetooth_address"), 5_000)
        check(asked.ok && BluetoothAdapter.checkBluetoothAddress(asked.output)) { "the phone's address: ${asked.outcome}" }
        return asked.output
    }

    override fun connect(address: String) = asShell {
        // Android's name for "each thing it can do", as its own settings ask for it.
        val status = BluetoothDevice::class.java.getMethod("connect").invoke(adapter.getRemoteDevice(address)) as Int
        check(status == 0) { "Android wouldn't connect it: $status" }
    }

    override fun prefer(address: String) = asShell {
        val done = BluetoothAdapter::class.java.getMethod("setActiveDevice", BluetoothDevice::class.java, Int::class.java).invoke(adapter, adapter.getRemoteDevice(address), FOR_CALLS) as Boolean
        check(done) { "Android wouldn't use it for calls" }
    }

    override fun destroy() = exitProcess(0)

    /** Android checks the rights of whoever called, and that is the app; and only a few kinds of exception get back to it. */
    private fun asShell(doing: () -> Unit) {
        val caller = clearCallingIdentity()
        try {
            doing()
        } catch (e: IllegalStateException) {
            throw e
        } catch (e: Exception) {
            throw IllegalStateException((e.cause ?: e).toString())
        } finally {
            restoreCallingIdentity(caller)
        }
    }

    private companion object {
        const val SHELL = "com.android.shell"

        /** BluetoothAdapter.ACTIVE_DEVICE_PHONE_CALL. */
        const val FOR_CALLS = 1
    }
}
