import NativePerfMonitor, {
  type NativeFrameSample,
  type NativeMemorySample,
} from '../specs/NativePerfMonitor';

const EMPTY_MEMORY: NativeMemorySample = {
  usedJsHeapMb: 0,
  totalJsHeapMb: 0,
  usedNativeMb: 0,
  totalNativeMb: 0,
  usedGraphicsMb: 0,
  appUsedMb: 0,
  deviceTotalMb: 0,
};

const EMPTY_FRAMES: NativeFrameSample = {
  uiFps: 0,
  jsFps: 0,
  droppedFrames: 0,
  jankCount: 0,
  maxFrameMs: 0,
  avgFrameMs: 0,
};

export class NativeCollector {
  private timer: ReturnType<typeof setInterval> | null = null;
  private started = false;

  start(intervalMs: number) {
    if (!NativePerfMonitor) return;
    if (!this.started) {
      NativePerfMonitor.start(intervalMs);
      this.started = true;
    }
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.started && NativePerfMonitor) {
      NativePerfMonitor.stop();
      this.started = false;
    }
  }

  reset() {
    NativePerfMonitor?.resetCounters();
  }

  async sampleMemory(): Promise<NativeMemorySample> {
    if (!NativePerfMonitor) return EMPTY_MEMORY;
    try {
      return await NativePerfMonitor.getMemory();
    } catch {
      return EMPTY_MEMORY;
    }
  }

  async sampleFrames(): Promise<NativeFrameSample> {
    if (!NativePerfMonitor) return EMPTY_FRAMES;
    try {
      return await NativePerfMonitor.getFrames();
    } catch {
      return EMPTY_FRAMES;
    }
  }

  markInteraction(name: string) {
    NativePerfMonitor?.markInteraction(name);
  }

  async endInteraction(name: string): Promise<number> {
    if (!NativePerfMonitor) return 0;
    try {
      return await NativePerfMonitor.endInteraction(name);
    } catch {
      return 0;
    }
  }
}

export const nativeCollector = new NativeCollector();
