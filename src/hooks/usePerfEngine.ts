import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {ProfilerOnRenderCallback} from 'react';
import {JsFpsCollector} from '../collectors/JsFpsCollector';
import {nativeCollector} from '../collectors/NativeCollector';
import {networkCollector} from '../collectors/NetworkCollector';
import {
  average,
  diagnosePerfIssue,
  DEFAULT_THEME,
  type FrameSnapshot,
  type InteractionRecord,
  type JankEvent,
  type MemorySnapshot,
  type NetworkRecord,
  type PerfIssue,
  type PerfReport,
  type PerfTheme,
  type RenderRecord,
} from '../types';

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

type Options = {
  enabled: boolean;
  sampleIntervalMs: number;
  jankThresholdMs: number;
  slowRenderThresholdMs: number;
  slowNetworkThresholdMs: number;
  trackNetwork: boolean;
  historySize: number;
  theme: PerfTheme;
  onSlowRender?: (record: RenderRecord) => void;
  onJank?: (event: JankEvent) => void;
  onNetwork?: (record: NetworkRecord) => void;
};

export function usePerfEngine(options: Options) {
  const {
    enabled,
    sampleIntervalMs,
    jankThresholdMs,
    slowRenderThresholdMs,
    slowNetworkThresholdMs,
    trackNetwork,
    historySize,
    theme,
    onSlowRender,
    onJank,
    onNetwork,
  } = options;

  const [memory, setMemory] = useState<MemorySnapshot | null>(null);
  const [frames, setFrames] = useState<FrameSnapshot | null>(null);
  const [memoryHistory, setMemoryHistory] = useState<number[]>([]);
  const [jsFpsHistory, setJsFpsHistory] = useState<number[]>([]);
  const [uiFpsHistory, setUiFpsHistory] = useState<number[]>([]);
  const [slowRenders, setSlowRenders] = useState<RenderRecord[]>([]);
  const [jankEvents, setJankEvents] = useState<JankEvent[]>([]);
  const [interactions, setInteractions] = useState<InteractionRecord[]>([]);
  const [network, setNetwork] = useState<NetworkRecord[]>([]);
  const [jsFps, setJsFps] = useState(60);
  const [recentJankCount, setRecentJankCount] = useState(0);
  const [issueTick, setIssueTick] = useState(0);

  const jsCollector = useRef(new JsFpsCollector()).current;
  const lastJankAt = useRef(0);
  const jsFpsRef = useRef(60);
  const jankTimesRef = useRef<number[]>([]);
  const hasUiSampleRef = useRef(false);
  const onNetworkRef = useRef(onNetwork);
  onNetworkRef.current = onNetwork;

  const pushHistory = useCallback((setter: typeof setMemoryHistory, value: number) => {
    setter(prev => {
      const next = [...prev, value];
      if (next.length > historySize) next.shift();
      return next;
    });
  }, [historySize]);

  const noteJank = useCallback(
    (event: JankEvent) => {
      const now = event.timestamp;
      jankTimesRef.current = [...jankTimesRef.current, now].filter(
        time => now - time <= 2000,
      );
      setRecentJankCount(jankTimesRef.current.length);
      setJankEvents(prev => [event, ...prev].slice(0, 100));
      setIssueTick(v => v + 1);
      onJank?.(event);
    },
    [onJank],
  );

  useEffect(() => {
    if (!enabled) {
      jsCollector.stop();
      nativeCollector.stop();
      networkCollector.stop();
      return;
    }

    nativeCollector.start(sampleIntervalMs);
    jsCollector.start((fps, maxFrameMs) => {
      jsFpsRef.current = fps;
      setJsFps(fps);
      pushHistory(setJsFpsHistory, fps);
      if (maxFrameMs >= jankThresholdMs) {
        const now = Date.now();
        if (now - lastJankAt.current > 200) {
          lastJankAt.current = now;
          noteJank({
            id: uid('jank'),
            timestamp: now,
            durationMs: maxFrameMs,
            source: 'js',
            note: `JS frame ${maxFrameMs.toFixed(1)}ms`,
          });
        }
      } else {
        const now = Date.now();
        jankTimesRef.current = jankTimesRef.current.filter(
          time => now - time <= 2000,
        );
        setRecentJankCount(jankTimesRef.current.length);
      }
    });

    if (trackNetwork) {
      networkCollector.start(record => {
        setNetwork(prev => {
          const idx = prev.findIndex(item => item.id === record.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = record;
            return next.slice(0, 100);
          }
          return [record, ...prev].slice(0, 100);
        });
        setIssueTick(v => v + 1);
        if (!record.pending) {
          onNetworkRef.current?.(record);
        }
      });
    }

    const timer = setInterval(async () => {
      const [mem, frame] = await Promise.all([
        nativeCollector.sampleMemory(),
        nativeCollector.sampleFrames(),
      ]);
      const now = Date.now();
      hasUiSampleRef.current = true;
      const memorySnap: MemorySnapshot = {...mem, timestamp: now};
      const frameSnap: FrameSnapshot = {
        ...frame,
        jsFps: frame.jsFps > 0 ? frame.jsFps : jsFpsRef.current,
        timestamp: now,
      };
      setMemory(memorySnap);
      setFrames(frameSnap);
      pushHistory(setMemoryHistory, memorySnap.appUsedMb || memorySnap.usedNativeMb);
      pushHistory(setUiFpsHistory, frameSnap.uiFps);
      networkCollector.tickPending(now);
      setIssueTick(v => v + 1);

      if (frame.maxFrameMs >= jankThresholdMs) {
        noteJank({
          id: uid('ui'),
          timestamp: now,
          durationMs: frame.maxFrameMs,
          source: 'ui',
          note: `UI frame ${frame.maxFrameMs.toFixed(1)}ms`,
        });
      } else {
        jankTimesRef.current = jankTimesRef.current.filter(
          time => now - time <= 2000,
        );
        setRecentJankCount(jankTimesRef.current.length);
      }
    }, Math.max(250, sampleIntervalMs));

    return () => {
      clearInterval(timer);
      jsCollector.stop();
      nativeCollector.stop();
      networkCollector.stop();
    };
  }, [
    enabled,
    jankThresholdMs,
    jsCollector,
    noteJank,
    pushHistory,
    sampleIntervalMs,
    trackNetwork,
  ]);

  const onRender: ProfilerOnRenderCallback = useCallback(
    (id, phase, actualDuration, baseDuration, startTime, commitTime) => {
      if (actualDuration < slowRenderThresholdMs) return;
      const record: RenderRecord = {
        id: String(id),
        phase: phase as RenderRecord['phase'],
        actualDuration,
        baseDuration,
        startTime,
        commitTime,
        timestamp: Date.now(),
      };
      setSlowRenders(prev => [record, ...prev].slice(0, 100));
      setIssueTick(v => v + 1);
      onSlowRender?.(record);
    },
    [onSlowRender, slowRenderThresholdMs],
  );

  const markInteraction = useCallback((name: string) => {
    nativeCollector.markInteraction(name);
  }, []);

  const endInteraction = useCallback(async (name: string) => {
    const durationMs = await nativeCollector.endInteraction(name);
    const record: InteractionRecord = {
      id: uid('ix'),
      name,
      startedAt: Date.now() - durationMs,
      endedAt: Date.now(),
      durationMs,
    };
    setInteractions(prev => [record, ...prev].slice(0, 50));
    return record;
  }, []);

  const reset = useCallback(() => {
    nativeCollector.reset();
    networkCollector.reset();
    jankTimesRef.current = [];
    setRecentJankCount(0);
    setSlowRenders([]);
    setJankEvents([]);
    setInteractions([]);
    setNetwork([]);
    setMemoryHistory([]);
    setJsFpsHistory([]);
    setUiFpsHistory([]);
    setIssueTick(v => v + 1);
  }, []);

  const issue: PerfIssue = useMemo(() => {
    return diagnosePerfIssue(
      {
        jsFps,
        uiFps: frames?.uiFps || 0,
        maxFrameMs: frames?.maxFrameMs || 0,
        avgFrameMs: frames?.avgFrameMs || 0,
        hasUiSample: hasUiSampleRef.current || !!frames,
        recentJank: jankEvents,
        recentRenders: slowRenders,
        recentNetwork: network,
        memory,
        slowNetworkThresholdMs,
      },
      theme || DEFAULT_THEME,
    );
    // issueTick forces re-evaluate while pending network ages
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    frames,
    issueTick,
    jankEvents,
    jsFps,
    memory,
    network,
    slowNetworkThresholdMs,
    slowRenders,
    theme,
  ]);

  const report = useMemo<PerfReport>(() => {
    return {
      createdAt: Date.now(),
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
      network,
      issue,
      averages: {
        jsFps: average(jsFpsHistory.length ? jsFpsHistory : [jsFps]),
        uiFps: average(uiFpsHistory),
        appUsedMb: average(memoryHistory),
      },
    };
  }, [
    frames,
    interactions,
    issue,
    jankEvents,
    jsFps,
    jsFpsHistory,
    memory,
    memoryHistory,
    network,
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
    network,
    issue,
    recentJankCount,
    hasUiSample: hasUiSampleRef.current || !!frames,
    onRender,
    markInteraction,
    endInteraction,
    reset,
    report,
  };
}
