type Listener = (fps: number, frameMs: number) => void;

/**
 * JS-thread FPS sampler using requestAnimationFrame.
 * This measures JS loop health, not the native UI thread.
 */
export class JsFpsCollector {
  private listener: Listener | null = null;
  private raf = 0;
  private last = 0;
  private frames = 0;
  private windowStart = 0;
  private running = false;

  start(listener: Listener) {
    this.listener = listener;
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.frames = 0;
    this.windowStart = 0;
    const loop = (now: number) => {
      if (!this.running) return;
      if (!this.windowStart) {
        this.windowStart = now;
        this.last = now;
      }
      const frameMs = now - this.last;
      this.last = now;
      this.frames += 1;
      const elapsed = now - this.windowStart;
      if (elapsed >= 500) {
        const fps = (this.frames * 1000) / elapsed;
        this.listener?.(fps, frameMs);
        this.frames = 0;
        this.windowStart = now;
      } else if (frameMs > 0) {
        // still emit frame duration for jank detection
        this.listener?.(Math.min(60, 1000 / Math.max(frameMs, 1)), frameMs);
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    this.listener = null;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
