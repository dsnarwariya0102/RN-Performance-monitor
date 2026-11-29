import type {ReactNode} from 'react';

export type Severity = 'good' | 'warn' | 'bad';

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
