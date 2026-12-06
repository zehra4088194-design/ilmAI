export interface GesturePoint { x: number; y: number }

/** Both fingers can report separately in one frame; use their final midpoint for one exact scale ratio. */
export class PinchZoomBatch {
  private distance = 0;
  private pending: { distance: number; point: GesturePoint } | null = null;

  start(distance: number) { this.distance = Number.isFinite(distance) && distance > 0 ? distance : 0; this.pending = null; }
  update(distance: number, point: GesturePoint) {
    if (this.distance > 0 && Number.isFinite(distance) && distance > 0 && Number.isFinite(point.x) && Number.isFinite(point.y)) {
      this.pending = { distance, point: { ...point } };
    }
  }
  take(): { delta: number; point: GesturePoint } | null {
    const next = this.pending;
    this.pending = null;
    if (!next || this.distance <= 0) return null;
    const delta = Math.log(this.distance / next.distance);
    this.distance = next.distance;
    return { delta, point: next.point };
  }
  clear() { this.distance = 0; this.pending = null; }
}

export class CameraKeyState {
  private held = new Set<string>();
  private shift = false;
  press(key: string, shift: boolean): boolean {
    const k = key.toLowerCase();
    if (!/^(arrowleft|arrowright|arrowup|arrowdown|w|a|s|d)$/.test(k)) {
      if (k !== 'shift' || ![...this.held].some(v => v.startsWith('arrow'))) return false;
    } else this.held.add(k);
    this.shift = shift;
    return true;
  }
  release(key: string, shift: boolean): boolean {
    const removed = this.held.delete(key.toLowerCase());
    const changed = this.shift !== shift;
    this.shift = shift;
    return removed || changed;
  }
  clear() { this.held.clear(); this.shift = false; }
  value() {
    const has = (key: string) => this.held.has(key) ? 1 : 0;
    const horizontal = has('arrowright') - has('arrowleft'), vertical = has('arrowdown') - has('arrowup');
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    return {
      nudgeAz: this.shift ? 0 : horizontal,
      nudgePol: this.shift ? 0 : vertical,
      nudgePanX: clamp(has('d') - has('a') + (this.shift ? horizontal : 0)),
      nudgePanY: clamp(has('w') - has('s') - (this.shift ? vertical : 0)),
    };
  }
}
