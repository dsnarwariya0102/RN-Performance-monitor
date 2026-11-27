type Listener = (fps: number, maxFrameMs: number) => void;

/**
 * JS-thread FPS sampler using requestAnimationFrame.
 * Emits at most ~2 times/sec so it never floods React state updates.
 */
export class JsFpsCollector {
  private listener: Listener | null = null;
  private raf = 0;
  private last = 0;
  private frames = 0;
  private windowStart = 0;
  private maxFrameMs = 0;
  private running = false;

  start(listener: Listener) {
    this.listener = listener;
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.frames = 0;
    this.windowStart = 0;
    this.maxFrameMs = 0;
    const loop = (now: number) => {
      if (!this.running) return;
      if (!this.windowStart) {
        this.windowStart = now;
        this.last = now;
      }
      const frameMs = now - this.last;
      this.last = now;
      if (frameMs > this.maxFrameMs) this.maxFrameMs = frameMs;
      this.frames += 1;
      const elapsed = now - this.windowStart;
      // Faster windows when stuttering so bubble color reacts quickly.
      const windowMs = this.maxFrameMs >= 32 || this.frames < 8 ? 250 : 400;
      if (elapsed >= windowMs) {
        const fps = (this.frames * 1000) / elapsed;
        this.listener?.(fps, this.maxFrameMs);
        this.frames = 0;
        this.windowStart = now;
        this.maxFrameMs = 0;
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
