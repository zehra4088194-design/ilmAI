/** Fullscreen + wake-lock helpers (feature-detected, never throw). */
type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void; webkitFullscreenEnabled?: boolean };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export const fullscreenSupported = () => {
  if (typeof document === 'undefined') return false;
  const d = document as FsDoc; const el = document.documentElement as FsEl;
  return !!((d.fullscreenEnabled && el.requestFullscreen) || (d.webkitFullscreenEnabled && el.webkitRequestFullscreen));
};
export const isFullscreen = () => { if (typeof document === 'undefined') return false; const d = document as FsDoc; return !!(d.fullscreenElement || d.webkitFullscreenElement); };
export async function toggleFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const d = document as FsDoc; const el = document.documentElement as FsEl;
  try {
    if (isFullscreen()) { if (d.exitFullscreen) await d.exitFullscreen(); else await d.webkitExitFullscreen?.(); }
    else if (el.requestFullscreen) await el.requestFullscreen();
    else await el.webkitRequestFullscreen?.();
  } catch { /* user denied / unsupported */ }
}

/** Screen wake lock holder. acquire() is idempotent; auto re-acquires when the tab becomes visible again. */
export class WakeLock {
  private s: WakeLockSentinel | null = null;
  private want = false;
  private pending = false;
  private generation = 0;
  private onVis = () => { if (this.want && document.visibilityState === 'visible') void this.request(); };
  private async request() {
    if (!this.want || this.pending || document.visibilityState !== 'visible') return;
    this.pending = true;
    const generation = this.generation;
    try {
      if (this.s && !this.s.released) return;
      if ('wakeLock' in navigator) {
        const sentinel = await navigator.wakeLock.request('screen');
        if (!this.want || generation !== this.generation) await sentinel.release();
        else this.s = sentinel;
      }
    } catch { /* not allowed (battery saver etc.) */ }
    finally {
      this.pending = false;
      if (this.want && generation !== this.generation) void this.request();
    }
  }
  acquire() { this.want = true; document.addEventListener('visibilitychange', this.onVis); void this.request(); }
  release() {
    this.want = false; this.generation++; document.removeEventListener('visibilitychange', this.onVis);
    const s = this.s; this.s = null; void s?.release().catch(() => undefined);
  }
}
