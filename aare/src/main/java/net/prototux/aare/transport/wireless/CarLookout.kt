package net.prototux.aare.transport.wireless

import android.annotation.SuppressLint
import android.bluetooth.BluetoothManager
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorManager
import android.hardware.TriggerEvent
import android.hardware.TriggerEventListener
import android.os.Handler
import android.os.Looper
import net.prototux.aare.DiagAapLog
import net.prototux.aare.DiagLog
import net.prototux.aare.service.ProjectionService

/**
 * Calls the wireless cars the phone is paired with, for when one doesn't call the phone: some adapters try only once, or not at all after a drive on a cable.
 * It does so whenever the phone starts to go somewhere, which Android notices by itself at next to no cost, and when it is asked to. The call is
 * no more than a question for what the car can do: a car that is there connects for that, and [net.prototux.aare.service.WirelessReceiver] goes on from there.
 * Main thread.
 */
class CarLookout(private val context: Context) {
    private val main = Handler(Looper.getMainLooper())
    private val sensors = context.getSystemService(SensorManager::class.java)
    private val motion: Sensor? = sensors.getDefaultSensor(Sensor.TYPE_SIGNIFICANT_MOTION)

    private val moved = object : TriggerEventListener() {
        override fun onTrigger(event: TriggerEvent) {
            look()
            // It tells once, and has to be asked again.
            main.postDelayed(::watch, REST_MS)
        }
    }

    fun start() {
        if (motion == null) return DiagLog.add("wireless: this phone doesn't notice when it moves, so the car has to call first")
        watch()
    }

    private fun watch() {
        sensors.requestTriggerSensor(moved, motion)
    }

    /** Is one of them there now? */
    @SuppressLint("MissingPermission")
    fun look() {
        if (ProjectionService.state.value.car != null) return
        if (WirelessConnector(context, DiagAapLog).missingPermissions().isNotEmpty()) return
        val adapter = context.getSystemService(BluetoothManager::class.java).adapter
        if (!adapter.isEnabled) return
        for (car in adapter.bondedDevices) if (WirelessConnector.isHeadUnit(car) && !WirelessConnector.isConnected(car)) car.fetchUuidsWithSdp()
    }

    private companion object {
        /** A walk moves the phone too: no more often than this. */
        const val REST_MS = 45_000L
    }
}
