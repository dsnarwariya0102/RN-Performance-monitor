import type {NetworkRecord} from '../types';

type Listener = (record: NetworkRecord) => void;

function uid() {
  return `net_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function methodOf(init?: RequestInit, input?: RequestInfo | URL): string {
  if (init?.method) return init.method.toUpperCase();
  if (typeof Request !== 'undefined' && input instanceof Request) {
    return input.method.toUpperCase();
  }
  return 'GET';
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return String(input);
}

/**
 * Patches global fetch to record API timing for the perf overlay.
 * Safe to start/stop multiple times; restores the original fetch on stop.
 */
export class NetworkCollector {
  private listener: Listener | null = null;
  private originalFetch: typeof fetch | null = null;
  private patched = false;
  private pending = new Map<string, NetworkRecord>();

  start(listener: Listener) {
    this.listener = listener;
    if (this.patched || typeof globalThis.fetch !== 'function') return;

    this.originalFetch = globalThis.fetch.bind(globalThis);
    const original = this.originalFetch;
    const self = this;

    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const id = uid();
      const startedAt = Date.now();
      const record: NetworkRecord = {
        id,
        method: methodOf(init, input),
        url: urlOf(input),
        startedAt,
        durationMs: 0,
        pending: true,
      };
      self.pending.set(id, record);
      self.listener?.(record);

      try {
        const response = await original(input, init);
        const endedAt = Date.now();
        const done: NetworkRecord = {
          ...record,
          endedAt,
          durationMs: endedAt - startedAt,
          pending: false,
          status: response.status,
          ok: response.ok,
        };
        self.pending.delete(id);
        self.listener?.(done);
        return response;
      } catch (error) {
        const endedAt = Date.now();
        const done: NetworkRecord = {
          ...record,
          endedAt,
          durationMs: endedAt - startedAt,
          pending: false,
          ok: false,
          error: error instanceof Error ? error.message : 'request failed',
        };
        self.pending.delete(id);
        self.listener?.(done);
        throw error;
      }
    };

    this.patched = true;
  }

  /** Refresh pending durations so slow in-flight APIs surface as NETWORK. */
  tickPending(now = Date.now()) {
    if (!this.listener) return;
    this.pending.forEach(record => {
      this.listener?.({
        ...record,
        durationMs: now - record.startedAt,
        pending: true,
      });
    });
  }

  stop() {
    if (this.patched && this.originalFetch) {
      globalThis.fetch = this.originalFetch;
    }
    this.patched = false;
    this.originalFetch = null;
    this.listener = null;
    this.pending.clear();
  }

  reset() {
    this.pending.clear();
  }
}

export const networkCollector = new NetworkCollector();
