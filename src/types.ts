import type {ReactNode} from 'react';

export type Severity = 'good' | 'warn' | 'bad';

/**
 * Plain-language lag cause for developers.
 * Goal: while using a screen, instantly know WHY it feels laggy.
 */
export type PerfCause =
  | 'ok'
  | 'heavy_render'
  | 'js_busy'
  | 'ui_block'
  | 'memory_pressure';

export type PerfIssue = {
  cause: PerfCause;
  /** Short badge text shown on the floating bubble */
  badge: string;
  /** One-line reason developers can understand immediately */
  title: string;
  /** What to check / fix next */
  hint: string;
  severity: Severity;
  colorKey: 'good' | 'warn' | 'bad' | 'accent';
};

export type MemorySnapshot = {
  timestamp: number;
  usedJsHeapMb: number;
  totalJsHeapMb: number;
  usedNativeMb: number;
  totalNativeMb: number;
  usedGraphicsMb: number;
  appUsedMb: number;
  deviceTotalMb: number;
};

export type FrameSnapshot = {
  timestamp: number;
  jsFps: number;
  uiFps: number;
  droppedFrames: number;
  jankCount: number;
  maxFrameMs: number;
  avgFrameMs: number;
};

export type RenderRecord = {
  id: string;
  screen: string;
  phase: 'mount' | 'update' | 'nested-update';
  actualDuration: number;
  baseDuration: number;
  startTime: number;
  commitTime: number;
  timestamp: number;
};

export type JankEvent = {
  id: string;
  screen: string;
  timestamp: number;
  durationMs: number;
  source: 'js' | 'ui';
  note?: string;
};

export type InteractionRecord = {
  id: string;
  name: string;
  screen: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
};

export type PerfTheme = {
  accent: string;
  good: string;
  warn: string;
  bad: string;
  background: string;
  card: string;
  text: string;
  muted: string;
  border: string;
};

export type PerfMonitorProps = {
  /** Master switch. Prefer `__DEV__ && enabled`. */
  enabled?: boolean;
  /** Current screen name, if you already track navigation state. */
  currentScreenName?: string;
  /** Lazy screen resolver, useful with React Navigation refs. */
  getCurrentScreenName?: () => string | undefined | null;
  /** Show floating bubble. Default true. */
  showFloatingButton?: boolean;
  /** Auto-open dashboard on mount. Default false. */
  initiallyOpen?: boolean;
  /** How often to sample native memory/FPS. Default 1000. */
  sampleIntervalMs?: number;
  /** Frames slower than this count as jank. Default 17. */
  jankThresholdMs?: number;
  /** React Profiler commits slower than this are listed. Default 16. */
  slowRenderThresholdMs?: number;
  /** Keep this many history points for charts. Default 60. */
  historySize?: number;
  /** Optional theme overrides. */
  theme?: Partial<PerfTheme>;
  /** Wrap your app tree for React render profiling. */
  children?: ReactNode;
  /** Called when a slow render is detected. */
  onSlowRender?: (record: RenderRecord) => void;
  /** Called when a jank spike is detected. */
  onJank?: (event: JankEvent) => void;
};

export type PerfMonitorApi = {
  open: () => void;
  close: () => void;
  toggle: () => void;
  reset: () => void;
  getReport: () => PerfReport;
};

export type PerfReport = {
  createdAt: number;
  currentScreen: string;
  issue: PerfIssue;
  memory: MemorySnapshot | null;
  frames: FrameSnapshot | null;
  slowRenders: RenderRecord[];
  jankEvents: JankEvent[];
  interactions: InteractionRecord[];
  averages: {
    jsFps: number;
    uiFps: number;
    appUsedMb: number;
  };
};

export const DEFAULT_THEME: PerfTheme = {
  accent: '#5B8CFF',
  good: '#22C55E',
  warn: '#F59E0B',
  bad: '#EF4444',
  background: '#0B1220',
  card: '#121A2B',
  text: '#F8FAFC',
  muted: '#94A3B8',
  border: '#243149',
};

export function severityForFps(fps: number): Severity {
  if (fps >= 55) return 'good';
  if (fps >= 40) return 'warn';
  return 'bad';
}

export function severityForFrameMs(ms: number, threshold = 17): Severity {
  if (ms <= threshold) return 'good';
  if (ms <= threshold * 2) return 'warn';
  return 'bad';
}

export function severityForMemory(usedMb: number, deviceTotalMb: number): Severity {
  if (deviceTotalMb <= 0) {
    if (usedMb < 200) return 'good';
    if (usedMb < 400) return 'warn';
    return 'bad';
  }
  const ratio = usedMb / deviceTotalMb;
  if (ratio < 0.15) return 'good';
  if (ratio < 0.3) return 'warn';
  return 'bad';
}

const OK_ISSUE: PerfIssue = {
  cause: 'ok',
  badge: 'SMOOTH',
  title: 'Screen feels smooth',
  hint: 'No major lag detected right now.',
  severity: 'good',
  colorKey: 'good',
};

/**
 * Decide the main reason a screen feels laggy, in plain developer language.
 *
 * Priority:
 * 1. Heavy React render
 * 2. UI/main thread block
 * 3. JS busy (logic / listeners / timers)
 * 4. Memory pressure
 */
export function diagnosePerfIssue(input: {
  jsFps: number;
  uiFps: number;
  maxFrameMs?: number;
  memoryMb?: number;
  deviceTotalMb?: number;
  recentSlowRender?: RenderRecord | null;
  recentJsJank?: JankEvent | null;
  recentUiJank?: JankEvent | null;
  now?: number;
}): PerfIssue {
  const now = input.now ?? Date.now();
  const jsSeverity = severityForFps(input.jsFps);
  const uiSeverity = severityForFps(input.uiFps || input.jsFps);
  const memSeverity = severityForMemory(
    input.memoryMb || 0,
    input.deviceTotalMb || 0,
  );
  const recentRender =
    input.recentSlowRender && now - input.recentSlowRender.timestamp < 2500
      ? input.recentSlowRender
      : null;
  const recentJsJank =
    input.recentJsJank && now - input.recentJsJank.timestamp < 2500
      ? input.recentJsJank
      : null;
  const recentUiJank =
    input.recentUiJank && now - input.recentUiJank.timestamp < 2500
      ? input.recentUiJank
      : null;

  // 1) React rendering is expensive on this screen
  if (recentRender && (jsSeverity !== 'good' || recentJsJank || recentUiJank)) {
    return {
      cause: 'heavy_render',
      badge: 'HEAVY RENDER',
      title: 'Lag from heavy React rendering',
      hint: `"${recentRender.id}" took ${Math.round(
        recentRender.actualDuration,
      )}ms. Check re-renders, large lists, inline functions, or Context updates.`,
      severity: 'bad',
      colorKey: 'accent',
    };
  }

  if (recentRender && recentRender.actualDuration >= 24) {
    return {
      cause: 'heavy_render',
      badge: 'HEAVY RENDER',
      title: 'Slow React commit detected',
      hint: `"${recentRender.id}" render is expensive. Optimize this component tree.`,
      severity: 'warn',
      colorKey: 'accent',
    };
  }

  // 2) Native/UI thread blocked (layout/animation/native work)
  if (
    uiSeverity === 'bad' ||
    (recentUiJank && recentUiJank.durationMs >= 24) ||
    (input.maxFrameMs || 0) >= 32
  ) {
    return {
      cause: 'ui_block',
      badge: 'UI BLOCK',
      title: 'UI / main thread is blocked',
      hint: 'Likely layout thrash, heavy native views, image decode, or animation work on the UI thread.',
      severity: 'bad',
      colorKey: 'bad',
    };
  }

  // 3) JS thread busy — often listeners, timers, bridge work, business logic
  if (jsSeverity === 'bad' || (recentJsJank && recentJsJank.durationMs >= 24)) {
    return {
      cause: 'js_busy',
      badge: 'JS BUSY',
      title: 'JS thread is busy',
      hint: 'Likely listeners, timers, state updates, JSON parsing, or other JS work. Not mainly a React render spike right now.',
      severity: 'bad',
      colorKey: 'bad',
    };
  }

  if (jsSeverity === 'warn' || uiSeverity === 'warn') {
    return {
      cause: jsSeverity !== 'good' ? 'js_busy' : 'ui_block',
      badge: jsSeverity !== 'good' ? 'JS BUSY' : 'UI SLOW',
      title:
        jsSeverity !== 'good'
          ? 'JS thread under pressure'
          : 'UI thread under pressure',
      hint:
        jsSeverity !== 'good'
          ? 'Screen may feel sticky. Check listeners, frequent setState, or JS-heavy work.'
          : 'Screen may hitch. Check native layout / animations.',
      severity: 'warn',
      colorKey: 'warn',
    };
  }

  // 4) Memory pressure can also make the screen feel laggy
  if (memSeverity === 'bad') {
    return {
      cause: 'memory_pressure',
      badge: 'MEMORY',
      title: 'High memory pressure',
      hint: 'App memory is high. Watch for image caches, leaked listeners, or screens not releasing data.',
      severity: 'bad',
      colorKey: 'warn',
    };
  }

  if (memSeverity === 'warn') {
    return {
      cause: 'memory_pressure',
      badge: 'MEMORY',
      title: 'Memory rising',
      hint: 'Keep an eye on memory while navigating screens.',
      severity: 'warn',
      colorKey: 'warn',
    };
  }

  return OK_ISSUE;
}

export function colorForIssue(issue: PerfIssue, theme: PerfTheme): string {
  if (issue.colorKey === 'accent') return theme.accent;
  if (issue.colorKey === 'warn') return theme.warn;
  if (issue.colorKey === 'bad') return theme.bad;
  return theme.good;
}

export function average(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function formatMb(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value >= 1024) return `${(value / 1024).toFixed(1)} GB`;
  return `${value.toFixed(0)} MB`;
}

export function formatMs(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (value < 10) return `${value.toFixed(1)} ms`;
  return `${Math.round(value)} ms`;
}

export function formatFps(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${Math.round(value)}`;
}
