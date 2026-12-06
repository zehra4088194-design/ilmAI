/**
 * Tiny pooled particle system for short-lived effects (photons, H⁺, ATP bursts, O₂ bubbles …).
 * Pure logic + typed arrays — rendered by <FxLayer/> as ONE instanced mesh (core + halo per slot).
 */
import { Color } from 'three';
import type { Vec3 } from '../../core/types';

export const T_LERP = 0;
export const T_DRIFT = 1;
export const T_RING = 2;

const COLS = new Map<string, [number, number, number]>();
export function rgb(hex: string): [number, number, number] {
  let c = COLS.get(hex);
  if (!c) {
    const k = new Color(hex);
    c = [k.r, k.g, k.b];
    COLS.set(hex, c);
  }
  return c;
}

export interface LerpOpts {
  tag?: number;
  stretch?: number;
  wob?: number;
  ctrl?: Vec3;
  delay?: number;
  linear?: boolean;
  halo?: number;
  /** 0 = fade in+out (default), 1 = no fade (chained segments), 2 = fade in only, 3 = fade out only */
  fade?: 0 | 1 | 2 | 3;
}

export class Fx {
  n: number;
  act: Uint8Array;
  typ: Uint8Array;
  tag: Uint8Array;
  lin: Uint8Array;
  fad: Uint8Array;
  age: Float32Array;
  dur: Float32Array;
  p0: Float32Array;
  p1: Float32Array;
  pc: Float32Array;
  hasC: Uint8Array;
  v: Float32Array;
  col: Float32Array;
  size: Float32Array;
  stretch: Float32Array;
  halo: Float32Array;
  wob: Float32Array;
  ph: Float32Array;
  pos: Float32Array;
  dir: Float32Array;
  finished: number[] = [];
  private next = 0;

  constructor(n: number) {
    this.n = n;
    this.act = new Uint8Array(n);
    this.typ = new Uint8Array(n);
    this.tag = new Uint8Array(n);
    this.lin = new Uint8Array(n);
    this.fad = new Uint8Array(n);
    this.hasC = new Uint8Array(n);
    this.age = new Float32Array(n);
    this.dur = new Float32Array(n);
    this.p0 = new Float32Array(n * 3);
    this.p1 = new Float32Array(n * 3);
    this.pc = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.stretch = new Float32Array(n);
    this.halo = new Float32Array(n);
    this.wob = new Float32Array(n);
    this.ph = new Float32Array(n);
    this.pos = new Float32Array(n * 3);
    this.dir = new Float32Array(n * 3);
  }

  /** Keep queued callbacks bound to this pool when the graphics tier changes. */
  resize(capacity: number) {
    const active = Array.from({ length: this.n }, (_, i) => i).filter((i) => this.act[i]);
    // Tagged particles complete simulation events; keep them before decorative effects.
    active.sort((a, b) => Number(!!this.tag[b]) - Number(!!this.tag[a]));
    const count = Math.max(capacity, active.filter((i) => this.tag[i]).length);
    if (count === this.n) return;
    const next = new Fx(count);
    const keys = ["act","typ","tag","lin","hasC","age","dur","p0","p1","pc","v","col","size","stretch","halo","wob","ph","pos","dir","fad"] as const;
    active.slice(0, count).forEach((old, i) => {
      for (const key of keys) {
        const source = this[key], stride = source.length / this.n;
        next[key].set(source.subarray(old * stride, (old + 1) * stride), i * stride);
      }
    });
    next.finished.push(...this.finished);
    Object.assign(this, next);
  }

  private alloc(): number {
    for (let k = 0; k < this.n; k++) {
      const i = (this.next + k) % this.n;
      if (!this.act[i]) {
        this.next = (i + 1) % this.n;
        return i;
      }
    }
    const i = this.next; // pool full → recycle the oldest-ish slot
    this.next = (i + 1) % this.n;
    return i;
  }

  private base(i: number, typ: number, dur: number, color: string, size: number, o: LerpOpts) {
    this.act[i] = 1;
    this.typ[i] = typ;
    this.age[i] = -(o.delay ?? 0);
    this.dur[i] = dur;
    this.tag[i] = o.tag ?? 0;
    this.lin[i] = o.linear ? 1 : 0;
    this.fad[i] = o.fade ?? 0;
    const c = rgb(color);
    this.col[i * 3] = c[0];
    this.col[i * 3 + 1] = c[1];
    this.col[i * 3 + 2] = c[2];
    this.size[i] = size;
    this.stretch[i] = o.stretch ?? 1;
    this.halo[i] = o.halo ?? 0.3;
    this.wob[i] = o.wob ?? 0;
    this.ph[i] = Math.random() * 6.283;
    this.hasC[i] = 0;
  }

  lerp(s: Vec3, e: Vec3, dur: number, color: string, size: number, o: LerpOpts = {}) {
    const i = this.alloc();
    this.base(i, T_LERP, dur, color, size, o);
    for (let k = 0; k < 3; k++) {
      this.p0[i * 3 + k] = s[k]!;
      this.p1[i * 3 + k] = e[k]!;
      this.pos[i * 3 + k] = s[k]!;
    }
    if (o.ctrl) {
      this.hasC[i] = 1;
      for (let k = 0; k < 3; k++) this.pc[i * 3 + k] = o.ctrl[k]!;
    }
    let dx = e[0] - s[0], dy = e[1] - s[1], dz = e[2] - s[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    this.dir[i * 3] = dx; this.dir[i * 3 + 1] = dy; this.dir[i * 3 + 2] = dz;
    return i;
  }

  /** constant velocity v (units/s) with exponential slow-down `damp` (1/s) and fade-out */
  drift(s: Vec3, v: Vec3, dur: number, color: string, size: number, damp = 1.5, o: LerpOpts = {}) {
    const i = this.alloc();
    this.base(i, T_DRIFT, dur, color, size, o);
    for (let k = 0; k < 3; k++) {
      this.p0[i * 3 + k] = s[k]!;
      this.v[i * 3 + k] = v[k]!;
      this.pos[i * 3 + k] = s[k]!;
    }
    this.pc[i * 3] = damp;
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    this.dir[i * 3] = v[0] / l; this.dir[i * 3 + 1] = v[1] / l; this.dir[i * 3 + 2] = v[2] / l;
    return i;
  }

  /** helical path around a vertical axis (proton riding the c-ring) */
  ring(centre: Vec3, radius: number, a0: number, da: number, y0: number, y1: number, dur: number, color: string, size: number, o: LerpOpts = {}) {
    const i = this.alloc();
    this.base(i, T_RING, dur, color, size, o);
    for (let k = 0; k < 3; k++) this.p0[i * 3 + k] = centre[k]!;
    this.v[i * 3] = radius; this.v[i * 3 + 1] = a0; this.v[i * 3 + 2] = da;
    this.pc[i * 3] = y0; this.pc[i * 3 + 1] = y1;
    this.pos[i * 3] = centre[0] + radius * Math.cos(a0);
    this.pos[i * 3 + 1] = y0;
    this.pos[i * 3 + 2] = centre[2] + radius * Math.sin(a0);
    return i;
  }

  update(dt: number) {
    this.finished.length = 0;
    for (let i = 0; i < this.n; i++) {
      if (!this.act[i]) continue;
      this.age[i] = this.age[i]! + dt;
      const a = this.age[i]!;
      if (a < 0) continue;
      const d = this.dur[i]!;
      if (a >= d) {
        this.act[i] = 0;
        if (this.tag[i]) this.finished.push(this.tag[i]!);
        continue;
      }
      const t = a / d;
      const o = i * 3;
      const typ = this.typ[i];
      if (typ === T_LERP) {
        const e = this.lin[i] ? t : t * t * (3 - 2 * t);
        const q = 1 - e;
        const w = this.wob[i]! * Math.sin(Math.PI * t) * Math.sin(this.ph[i]! + a * 7);
        if (this.hasC[i]) {
          for (let k = 0; k < 3; k++) this.pos[o + k] = q * q * this.p0[o + k]! + 2 * q * e * this.pc[o + k]! + e * e * this.p1[o + k]!;
        } else {
          for (let k = 0; k < 3; k++) this.pos[o + k] = q * this.p0[o + k]! + e * this.p1[o + k]!;
        }
        this.pos[o + 1] = this.pos[o + 1]! + w;
        this.pos[o + 2] = this.pos[o + 2]! + w * 0.7;
      } else if (typ === T_DRIFT) {
        const damp = this.pc[o]!;
        const k = (1 - Math.exp(-damp * a)) / damp;
        for (let j = 0; j < 3; j++) this.pos[o + j] = this.p0[o + j]! + this.v[o + j]! * k;
        this.pos[o + 1] = this.pos[o + 1]! + this.wob[i]! * Math.sin(this.ph[i]! + a * 4);
      } else {
        const e = t * t * (3 - 2 * t);
        const ang = this.v[o + 1]! + this.v[o + 2]! * e;
        this.pos[o] = this.p0[o]! + this.v[o]! * Math.cos(ang);
        this.pos[o + 1] = this.pc[o]! + (this.pc[o + 1]! - this.pc[o]!) * e;
        this.pos[o + 2] = this.p0[o + 2]! + this.v[o]! * Math.sin(ang);
      }
    }
  }

  /** brightness envelope 0..1 */
  alpha(i: number): number {
    const a = this.age[i]!;
    if (a < 0) return 0;
    const d = this.dur[i]!;
    const f = this.fad[i];
    if (f === 1) return 1;
    const fin = Math.min(1, a / 0.12), fout = Math.min(1, (d - a) / Math.max(0.12, d * 0.3));
    return f === 2 ? fin : f === 3 ? fout : fin * fout;
  }

  clear() {
    this.act.fill(0);
  }
}
