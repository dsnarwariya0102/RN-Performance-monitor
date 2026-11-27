package com.rnperfmonitor

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext

class RNPerfMonitorModule(reactContext: ReactApplicationContext) :
    NativePerfMonitorSpec(reactContext) {
    private val impl = PerfMonitorImpl(reactContext)

    override fun start(sampleIntervalMs: Double) = impl.start(sampleIntervalMs)
    override fun stop() = impl.stop()
    override fun getMemory(promise: Promise) = impl.getMemory(promise)
    override fun getFrames(promise: Promise) = impl.getFrames(promise)
    override fun resetCounters() = impl.resetCounters()
    override fun markInteraction(name: String) = impl.markInteraction(name)
    override fun endInteraction(name: String, promise: Promise) = impl.endInteraction(name, promise)

    companion object {
        const val NAME = NativePerfMonitorSpec.NAME
    }
}
