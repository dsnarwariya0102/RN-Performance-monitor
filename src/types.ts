import type {ReactNode} from 'react';

export type Severity = 'good' | 'warn' | 'bad';

/** Why the app feels slow — shown on bubble + dashboard. */
export type PerfCause =
  | 'ok'
  | 'render'
  | 'render_block'
  | 'ui_block'
  | 'js_block'
  | 'network'
  | 'memory';

export type PerfIssue = {
  cause: PerfCause;
  severity: Severity;
  /** Short bubble badge: OK / RENDER / UI BLOCK / NETWORK */
  label: string;
  /** One-line explanation for humans */
  detail: string;
  color: string;
  tint: string;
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
  phase: 'mount' | 'update' | 'nested-update';
  actualDuration: number;
  baseDuration: number;
  startTime: number;
  commitTime: number;
  timestamp: number;
};

export type JankEvent = {
  id: string;
  timestamp: number;
  durationMs: number;
  source: 'js' | 'ui';
  note?: string;
};

export type InteractionRecord = {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
};

export type NetworkRecord = {
  id: string;
  method: string;
  url: string;
  status?: number;
  startedAt: number;
  endedAt?: number;
  durationMs: number;
  pending: boolean;
  ok?: boolean;
  error?: string;
};

export type PerfTheme = {
  accent: string;
  good: string;
  warn: string;
  bad: string;
  render: string;
  network: string;
  background: string;
  card: string;
  text: string;
  muted: string;
  border: string;
};

export type PerfMonitorProps = {
  /** Master switch. Prefer `__DEV__ && enabled`. */
  enabled?: boolean;
  /** Show floating bubble. Default true. */
  showFloatingButton?: boolean;
  /** Auto-open dashboard on mount. Default false. */
  initiallyOpen?: boolean;
  /** How often to sample native memory/FPS. Default 500. */
  sampleIntervalMs?: number;
  /** Frames slower than this count as jank. Default 17. */
  jankThresholdMs?: number;
  /** React Profiler commits slower than this are listed. Default 16. */
  slowRenderThresholdMs?: number;
  /** API calls slower than this count as NETWORK issue. Default 1000. */
  slowNetworkThresholdMs?: number;
  /** Auto-patch global fetch to track API timing. Default true. */
  trackNetwork?: boolean;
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
  /** Called when a network request finishes (or goes slow while pending). */
  onNetwork?: (record: NetworkRecord) => void;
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
  memory: MemorySnapshot | null;
  frames: FrameSnapshot | null;
  slowRenders: RenderRecord[];
  jankEvents: JankEvent[];
  interactions: InteractionRecord[];
  network: NetworkRecord[];
  issue: PerfIssue;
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
  render: '#A855F7',
  network: '#F97316',
  background: '#0B1220',
  card: '#121A2B',
  text: '#F8FAFC',
  muted: '#94A3B8',
  border: '#243149',
};

export function severityForFps(fps: number): Severity {
  if (!Number.isFinite(fps) || fps <= 0) return 'bad';
  if (fps >= 55) return 'good';
  if (fps >= 40) return 'warn';
  return 'bad';
}

export function severityForFrameMs(ms: number, threshold = 17): Severity {
  if (!Number.isFinite(ms) || ms <= 0) return 'good';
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

export function severityForNetworkMs(ms: number, threshold = 1000): Severity {
  if (!Number.isFinite(ms) || ms <= 0) return 'good';
  if (ms < threshold) return 'good';
  if (ms < threshold * 2) return 'warn';
  return 'bad';
}

export function worstSeverity(...values: Severity[]): Severity {
  if (values.includes('bad')) return 'bad';
  if (values.includes('warn')) return 'warn';
  return 'good';
}

/**
 * Bubble / health color from live metrics.
 * Uses JS + UI FPS independently (does NOT fall back UI→JS),
 * plus frame spikes and recent jank so blocked UI turns red fast.
 */
export function severityForLivePerf(input: {
  jsFps: number;
  uiFps: number;
  maxFrameMs?: number;
  avgFrameMs?: number;
  recentJankCount?: number;
  hasUiSample?: boolean;
}): Severity {
  const {
    jsFps,
    uiFps,
    maxFrameMs = 0,
    avgFrameMs = 0,
    recentJankCount = 0,
    hasUiSample = uiFps > 0,
  } = input;

  const parts: Severity[] = [severityForFps(jsFps)];

  if (hasUiSample) {
    parts.push(severityForFps(uiFps));
  }

  parts.push(severityForFrameMs(maxFrameMs));
  if (avgFrameMs > 22) parts.push('warn');
  if (avgFrameMs > 32) parts.push('bad');

  if (recentJankCount >= 1) parts.push('warn');
  if (recentJankCount >= 3) parts.push('bad');

  return worstSeverity(...parts);
}

function issueOf(
  cause: PerfCause,
  severity: Severity,
  label: string,
  detail: string,
  theme: PerfTheme,
): PerfIssue {
  const color =
    cause === 'ok'
      ? theme.good
      : cause === 'network'
        ? theme.network
        : cause === 'render'
          ? theme.render
          : cause === 'memory'
            ? theme.warn
            : theme.bad;

  const tint =
    cause === 'ok'
      ? '#10261A'
      : cause === 'network'
        ? '#2A1A10'
        : cause === 'render'
          ? '#1E1230'
          : cause === 'memory'
            ? '#2A2110'
            : '#2A1216';

  return {cause, severity, label, detail, color, tint};
}

/**
 * Pick the main reason the app feels slow so the bubble can explain it.
 * Priority: UI/JS block (esp. from renders) → heavy render → slow API → memory → OK.
 */
export function diagnosePerfIssue(
  input: {
    jsFps: number;
    uiFps: number;
    maxFrameMs?: number;
    avgFrameMs?: number;
    hasUiSample?: boolean;
    recentJank?: JankEvent[];
    recentRenders?: RenderRecord[];
    recentNetwork?: NetworkRecord[];
    memory?: MemorySnapshot | null;
    slowNetworkThresholdMs?: number;
    now?: number;
  },
  theme: PerfTheme = DEFAULT_THEME,
): PerfIssue {
  const now = input.now ?? Date.now();
  const windowMs = 2500;
  const netThreshold = input.slowNetworkThresholdMs ?? 1000;

  const recentJank = (input.recentJank || []).filter(
    e => now - e.timestamp <= windowMs,
  );
  const recentRenders = (input.recentRenders || []).filter(
    e => now - e.timestamp <= windowMs,
  );
  const recentNetwork = (input.recentNetwork || []).filter(e => {
    if (e.pending) return now - e.startedAt >= netThreshold;
    return (
      now - (e.endedAt || e.startedAt) <= 5000 && e.durationMs >= netThreshold
    );
  });

  const jsSev = severityForFps(input.jsFps);
  const uiSev =
    input.hasUiSample !== false && (input.uiFps > 0 || input.hasUiSample)
      ? severityForFps(input.uiFps)
      : 'good';
  const frameSev = severityForFrameMs(input.maxFrameMs || 0);
  const blocked =
    jsSev !== 'good' ||
    uiSev !== 'good' ||
    frameSev === 'bad' ||
    recentJank.length > 0;

  const uiJank = recentJank.some(e => e.source === 'ui') || uiSev === 'bad';
  const jsJank = recentJank.some(e => e.source === 'js') || jsSev === 'bad';
  const heaviestRender = recentRenders[0];
  const slowestNet = [...recentNetwork].sort(
    (a, b) => b.durationMs - a.durationMs,
  )[0];

  if (blocked && recentRenders.length > 0) {
    return issueOf(
      'render_block',
      'bad',
      'UI BLOCK',
      `UI/JS blocked — likely heavy render (${heaviestRender.id} ${Math.round(
        heaviestRender.actualDuration,
      )}ms)`,
      theme,
    );
  }

  if (blocked && uiJank) {
    return issueOf(
      'ui_block',
      uiSev === 'warn' && frameSev !== 'bad' ? 'warn' : 'bad',
      'UI BLOCK',
      `UI thread stuttering · UI ${Math.round(input.uiFps || 0)}fps · max frame ${Math.round(
        input.maxFrameMs || 0,
      )}ms`,
      theme,
    );
  }

  if (blocked && jsJank) {
    return issueOf(
      'js_block',
      jsSev === 'warn' ? 'warn' : 'bad',
      'JS BLOCK',
      `JS thread busy · JS ${Math.round(input.jsFps)}fps`,
      theme,
    );
  }

  if (recentRenders.length > 0) {
    const sev =
      heaviestRender.actualDuration >= 50
        ? 'bad'
        : heaviestRender.actualDuration >= 24
          ? 'warn'
          : 'warn';
    return issueOf(
      'render',
      sev,
      'RENDER',
      `Heavy React render · ${heaviestRender.id} ${Math.round(
        heaviestRender.actualDuration,
      )}ms`,
      theme,
    );
  }

  if (slowestNet) {
    const sev = severityForNetworkMs(slowestNet.durationMs, netThreshold);
    const host = (() => {
      try {
        return slowestNet.url.replace(/^https?:\/\//, '').split('/')[0];
      } catch {
        return slowestNet.url.slice(0, 40);
      }
    })();
    return issueOf(
      'network',
      sev,
      'NETWORK',
      slowestNet.pending
        ? `API still waiting · ${host} ${Math.round(slowestNet.durationMs)}ms+`
        : `Slow API · ${slowestNet.method} ${host} ${Math.round(
            slowestNet.durationMs,
          )}ms`,
      theme,
    );
  }

  const mem = input.memory;
  if (mem) {
    const memSev = severityForMemory(mem.appUsedMb || 0, mem.deviceTotalMb || 0);
    if (memSev !== 'good') {
      return issueOf(
        'memory',
        memSev,
        'MEMORY',
        `High memory · ${Math.round(mem.appUsedMb || 0)}MB`,
        theme,
      );
    }
  }

  return issueOf('ok', 'good', 'OK', 'Rendering + UI + network look healthy', theme);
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

/** Shorten URL for list UI */
export function formatUrl(url: string, max = 48): string {
  const cleaned = url.replace(/^https?:\/\//, '');
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1)}…`;
}
