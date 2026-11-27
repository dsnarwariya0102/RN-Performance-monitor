package com.rnperfmonitor

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import android.os.Debug
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Choreographer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.max

class PerfMonitorImpl(private val reactContext: ReactApplicationContext) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var running = false
    private var frameCallback: Choreographer.FrameCallback? = null

    @Volatile private var uiFps = 0.0
    @Volatile private var droppedFrames = 0
    @Volatile private var jankCount = 0
    @Volatile private var maxFrameMs = 0.0
    @Volatile private var avgFrameMs = 0.0

    private var windowFrames = 0
    private var windowStartNs = 0L
    private var lastFrameNs = 0L
    private var sumFrameMs = 0.0
    private var countedFrames = 0

    private val interactions = ConcurrentHashMap<String, Long>()

    fun start(sampleIntervalMs: Double) {
        if (running) return
        running = true
        resetWindow()
        val callback = object : Choreographer.FrameCallback {
            override fun doFrame(frameTimeNs: Long) {
                if (!running) return
                try {
                    if (lastFrameNs > 0L) {
                        val frameMs = (frameTimeNs - lastFrameNs) / 1_000_000.0
                        sumFrameMs += frameMs
                        countedFrames += 1
                        if (frameMs > maxFrameMs) maxFrameMs = frameMs
                        if (frameMs > 17.0) {
                            jankCount += 1
                            val dropped = ((frameMs / 16.666).toInt() - 1).coerceAtLeast(0)
                            droppedFrames += dropped
                        }
                    }
                    lastFrameNs = frameTimeNs
                    if (windowStartNs == 0L) windowStartNs = frameTimeNs
                    windowFrames += 1
                    val elapsedMs = (frameTimeNs - windowStartNs) / 1_000_000.0
                    if (elapsedMs >= 500.0) {
                        uiFps = (windowFrames * 1000.0) / elapsedMs
                        avgFrameMs = if (countedFrames > 0) sumFrameMs / countedFrames else 0.0
                        windowFrames = 0
                        windowStartNs = frameTimeNs
                        sumFrameMs = 0.0
                        countedFrames = 0
                    }
                    if (running) {
                        Choreographer.getInstance().postFrameCallback(this)
                    }
                } catch (_: Exception) {
                    running = false
                }
            }
        }
        frameCallback = callback
        mainHandler.post {
            try {
                Choreographer.getInstance().postFrameCallback(callback)
            } catch (_: Exception) {
                running = false
            }
        }
    }

    fun stop() {
        running = false
        val active = frameCallback
        frameCallback = null
        if (active != null) {
            mainHandler.post {
                try {
                    Choreographer.getInstance().removeFrameCallback(active)
                } catch (_: Exception) {
                }
            }
        }
    }

    fun resetCounters() {
        droppedFrames = 0
        jankCount = 0
        maxFrameMs = 0.0
        avgFrameMs = 0.0
        uiFps = 0.0
        resetWindow()
        interactions.clear()
    }

    private fun resetWindow() {
        windowFrames = 0
        windowStartNs = 0L
        lastFrameNs = 0L
        sumFrameMs = 0.0
        countedFrames = 0
    }

    fun getMemory(promise: Promise) {
        try {
            val runtime = Runtime.getRuntime()
            val usedJs = (runtime.totalMemory() - runtime.freeMemory()) / (1024.0 * 1024.0)
            val totalJs = runtime.totalMemory() / (1024.0 * 1024.0)

            val memInfo = Debug.MemoryInfo()
            Debug.getMemoryInfo(memInfo)
            val nativeMb = memInfo.nativePss / 1024.0
            val graphicsMb = if (Build.VERSION.SDK_INT >= 23) {
                (memInfo.getMemoryStat("summary.graphics")?.toDoubleOrNull() ?: 0.0) / 1024.0
            } else {
                0.0
            }
            val totalPssMb = memInfo.totalPss / 1024.0

            val am = reactContext.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val info = ActivityManager.MemoryInfo()
            am.getMemoryInfo(info)
            val deviceTotalMb = info.totalMem / (1024.0 * 1024.0)

            promise.resolve(
                Arguments.createMap().apply {
                    putDouble("usedJsHeapMb", usedJs)
                    putDouble("totalJsHeapMb", totalJs)
                    putDouble("usedNativeMb", nativeMb)
                    putDouble("totalNativeMb", max(nativeMb, totalPssMb))
                    putDouble("usedGraphicsMb", graphicsMb)
                    putDouble("appUsedMb", totalPssMb)
                    putDouble("deviceTotalMb", deviceTotalMb)
                },
            )
        } catch (error: Exception) {
            promise.reject("MEMORY", error.message, error)
        }
    }

    fun getFrames(promise: Promise) {
        promise.resolve(
            Arguments.createMap().apply {
                putDouble("uiFps", uiFps)
                putDouble("jsFps", 0.0)
                putDouble("droppedFrames", droppedFrames.toDouble())
                putDouble("jankCount", jankCount.toDouble())
                putDouble("maxFrameMs", maxFrameMs)
                putDouble("avgFrameMs", avgFrameMs)
            },
        )
    }

    fun markInteraction(name: String) {
        interactions[name] = SystemClock.elapsedRealtime()
    }

    fun endInteraction(name: String, promise: Promise) {
        val started = interactions.remove(name)
        if (started == null) {
            promise.resolve(0.0)
            return
        }
        promise.resolve((SystemClock.elapsedRealtime() - started).toDouble())
    }
}
