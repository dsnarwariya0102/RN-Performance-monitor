package com.rnperfmonitor

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class RNPerfMonitorModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {
    private val impl = PerfMonitorImpl(reactContext)

    override fun getName(): String = NAME

    @ReactMethod
    fun start(sampleIntervalMs: Double) = impl.start(sampleIntervalMs)

    @ReactMethod
    fun stop() = impl.stop()

    @ReactMethod
    fun getMemory(promise: Promise) = impl.getMemory(promise)

    @ReactMethod
    fun getFrames(promise: Promise) = impl.getFrames(promise)

    @ReactMethod
    fun resetCounters() = impl.resetCounters()

    @ReactMethod
    fun markInteraction(name: String) = impl.markInteraction(name)

    @ReactMethod
    fun endInteraction(name: String, promise: Promise) = impl.endInteraction(name, promise)

    companion object {
        const val NAME = "RNPerfMonitor"
    }
}
