import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {ProfilerOnRenderCallback} from 'react';
import {JsFpsCollector} from '../collectors/JsFpsCollector';
import {nativeCollector} from '../collectors/NativeCollector';
import {
  average,
  type FrameSnapshot,
  type InteractionRecord,
  type JankEvent,
  type MemorySnapshot,
  type PerfReport,
  type RenderRecord,
} from '../types';

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeScreenName(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : 'Unknown';
}

type Options = {
  enabled: boolean;
  getCurrentScreenName?: () => string | undefined | null;
  sampleIntervalMs: number;
  jankThresholdMs: number;
  slowRenderThresholdMs: number;
  historySize: number;
  onSlowRender?: (record: RenderRecord) => void;
  onJank?: (event: JankEvent) => void;
};

export function usePerfEngine(options: Options) {
  const {
    enabled,
    getCurrentScreenName,
    sampleIntervalMs,
    jankThresholdMs,
    slowRenderThresholdMs,
    historySize,
    onSlowRender,
    onJank,
  } = options;

  const [memory, setMemory] = useState<MemorySnapshot | null>(null);
  const [frames, setFrames] = useState<FrameSnapshot | null>(null);
  const [memoryHistory, setMemoryHistory] = useState<number[]>([]);
  const [jsFpsHistory, setJsFpsHistory] = useState<number[]>([]);
  const [uiFpsHistory, setUiFpsHistory] = useState<number[]>([]);
  const [slowRenders, setSlowRenders] = useState<RenderRecord[]>([]);
  const [jankEvents, setJankEvents] = useState<JankEvent[]>([]);
  const [interactions, setInteractions] = useState<InteractionRecord[]>([]);
  const [jsFps, setJsFps] = useState(60);

  const jsCollector = useRef(new JsFpsCollector()).current;
  const lastJankAt = useRef(0);
  const jsFpsRef = useRef(60);
  const getScreenName = useCallback(
    () => normalizeScreenName(getCurrentScreenName?.()),
    [getCurrentScreenName],
  );

  const pushHistory = useCallback((setter: typeof setMemoryHistory, value: number) => {
    setter(prev => {
      const next = [...prev, value];
      if (next.length > historySize) next.shift();
      return next;
    });
  }, [historySize]);

  useEffect(() => {
    if (!enabled) {
      jsCollector.stop();
      nativeCollector.stop();
      return;
    }

    nativeCollector.start(sampleIntervalMs);
    jsCollector.start((fps, maxFrameMs) => {
      jsFpsRef.current = fps;
      setJsFps(fps);
      pushHistory(setJsFpsHistory, fps);
      if (maxFrameMs >= jankThresholdMs) {
        const now = Date.now();
        if (now - lastJankAt.current > 250) {
          lastJankAt.current = now;
          const event: JankEvent = {
            id: uid('jank'),
            screen: getScreenName(),
            timestamp: now,
            durationMs: maxFrameMs,
            source: 'js',
            note: `JS frame ${maxFrameMs.toFixed(1)}ms`,
          };
          setJankEvents(prev => [event, ...prev].slice(0, 100));
          onJank?.(event);
        }
      }
    });

    const timer = setInterval(async () => {
      const [mem, frame] = await Promise.all([
        nativeCollector.sampleMemory(),
        nativeCollector.sampleFrames(),
      ]);
      const now = Date.now();
      const memorySnap: MemorySnapshot = {...mem, timestamp: now};
      const frameSnap: FrameSnapshot = {
        ...frame,
        jsFps: frame.jsFps > 0 ? frame.jsFps : jsFpsRef.current,
        timestamp: now,
      };
      setMemory(memorySnap);
      setFrames(frameSnap);
      pushHistory(setMemoryHistory, memorySnap.appUsedMb || memorySnap.usedNativeMb);
      pushHistory(setUiFpsHistory, frameSnap.uiFps || 0);

      if (frame.maxFrameMs >= jankThresholdMs) {
        const event: JankEvent = {
          id: uid('ui'),
          screen: getScreenName(),
          timestamp: now,
          durationMs: frame.maxFrameMs,
          source: 'ui',
          note: `UI frame ${frame.maxFrameMs.toFixed(1)}ms`,
        };
        setJankEvents(prev => [event, ...prev].slice(0, 100));
        onJank?.(event);
      }
    }, sampleIntervalMs);

    return () => {
      clearInterval(timer);
      jsCollector.stop();
      nativeCollector.stop();
    };
  }, [
    enabled,
    getScreenName,
    jankThresholdMs,
    jsCollector,
    onJank,
    pushHistory,
    sampleIntervalMs,
  ]);

  const onRender: ProfilerOnRenderCallback = useCallback(
    (id, phase, actualDuration, baseDuration, startTime, commitTime) => {
      if (actualDuration < slowRenderThresholdMs) return;
      const record: RenderRecord = {
        id: String(id),
        screen: getScreenName(),
        phase: phase as RenderRecord['phase'],
        actualDuration,
        baseDuration,
        startTime,
        commitTime,
        timestamp: Date.now(),
      };
      setSlowRenders(prev => [record, ...prev].slice(0, 100));
      onSlowRender?.(record);
    },
    [getScreenName, onSlowRender, slowRenderThresholdMs],
  );

  const markInteraction = useCallback((name: string) => {
    nativeCollector.markInteraction(name);
  }, []);

  const endInteraction = useCallback(async (name: string) => {
    const durationMs = await nativeCollector.endInteraction(name);
    const record: InteractionRecord = {
      id: uid('ix'),
      name,
      screen: getScreenName(),
      startedAt: Date.now() - durationMs,
      endedAt: Date.now(),
      durationMs,
    };
    setInteractions(prev => [record, ...prev].slice(0, 50));
    return record;
  }, [getScreenName]);

  const reset = useCallback(() => {
    nativeCollector.reset();
    setSlowRenders([]);
    setJankEvents([]);
    setInteractions([]);
    setMemoryHistory([]);
    setJsFpsHistory([]);
    setUiFpsHistory([]);
  }, []);

  const report = useMemo<PerfReport>(() => {
    return {
      createdAt: Date.now(),
      currentScreen: getScreenName(),
      memory,
      frames: frames
        ? {...frames, jsFps: frames.jsFps || jsFps}
        : {
            timestamp: Date.now(),
            jsFps,
            uiFps: 0,
            droppedFrames: 0,
            jankCount: 0,
            maxFrameMs: 0,
            avgFrameMs: 0,
          },
      slowRenders,
      jankEvents,
      interactions,
      averages: {
        jsFps: average(jsFpsHistory.length ? jsFpsHistory : [jsFps]),
        uiFps: average(uiFpsHistory),
        appUsedMb: average(memoryHistory),
      },
    };
  }, [
    frames,
    getScreenName,
    interactions,
    jankEvents,
    jsFps,
    jsFpsHistory,
    memory,
    memoryHistory,
    slowRenders,
    uiFpsHistory,
  ]);

  return {
    memory,
    frames: frames ? {...frames, jsFps: frames.jsFps || jsFps} : null,
    jsFps,
    memoryHistory,
    jsFpsHistory,
    uiFpsHistory,
    slowRenders,
    jankEvents,
    interactions,
    onRender,
    markInteraction,
    endInteraction,
    reset,
    report,
  };
}
