import { armAngle, ARMS } from "./structure.ts";
import { gauss, mulberry32 } from "./rng.ts";

export const WAVE_SPEED = 380; // ly per Myr (~115 km/s), illustrative
export const HII_CAP = 260;
export const NEW_STAR_CAP = 5200;
const SPACING = 1150; // ly of wave travel between starbursts on the same arm
const HII_LIFE = 55; // Myr (real HII regions last a few Myr; stretched so time-lapse shows them)
const STAR_LIFE = 110;

export type Wave = { r: number; age: number; next: Float64Array; rStart: number };
/** Star formation triggered by density waves: an expanding ripple crosses spiral arms and ignites starbursts there. */
export class StarFormation {
  waves: Wave[] = [];
  rand = mulberry32(2024);
  // HII regions (pattern frame)
  hx = new Float64Array(HII_CAP);
  hy = new Float64Array(HII_CAP);
  hsize = new Float32Array(HII_CAP);
  hage = new Float32Array(HII_CAP);
  hlife = new Float32Array(HII_CAP);
  hcount = 0;
  hhead = 0;
  // new stars (pattern frame)
  sx = new Float64Array(NEW_STAR_CAP);
  sy = new Float64Array(NEW_STAR_CAP);
  sz = new Float32Array(NEW_STAR_CAP);
  sage = new Float32Array(NEW_STAR_CAP);
  slife = new Float32Array(NEW_STAR_CAP);
  scount = 0;
  shead = 0;
  /** Total star-forming regions ignited so far (the mission counter). */
  formed = 0;
  starsBorn = 0;

  trigger(r: number) {
    const next = new Float64Array(ARMS.length);
    for (let i = 0; i < ARMS.length; i++) next[i] = r;
    this.waves.push({ r, age: 0, next, rStart: r });
    if (this.waves.length > 4) this.waves.shift();
  }
  step(dt: number) {
    for (const w of this.waves) {
      const r0 = w.r;
      w.r += WAVE_SPEED * dt;
      w.age += dt;
      for (let i = 0; i < ARMS.length; i++) {
        const arm = ARMS[i];
        while (w.next[i] <= w.r) {
          const rr = w.next[i];
          w.next[i] += SPACING * (0.8 + 0.5 * this.rand());
          if (rr >= arm.rStart && rr <= arm.rEnd && (arm.amp >= 0.6 || this.rand() < 0.5))
            this.ignite(armAngle(arm.j, rr), rr, arm.amp);
        }
      }
      void r0;
    }
    this.waves = this.waves.filter((w) => w.r < 62000);
    for (let i = 0; i < this.hcount; i++) this.hage[i] += dt;
    for (let i = 0; i < this.scount; i++) this.sage[i] += dt;
  }
  private ignite(theta: number, r: number, amp: number) {
    const th = theta + (gauss(this.rand) * 700) / r;
    const x = r * Math.cos(th);
    const y = r * Math.sin(th);
    const i = this.hhead;
    this.hx[i] = x;
    this.hy[i] = y;
    this.hsize[i] = 700 + this.rand() * 900 * amp;
    this.hage[i] = 0;
    this.hlife[i] = HII_LIFE * (0.7 + 0.6 * this.rand());
    this.hhead = (this.hhead + 1) % HII_CAP;
    if (this.hcount < HII_CAP) this.hcount++;
    this.formed++;
    const nStars = 22;
    for (let k = 0; k < nStars; k++) {
      const j = this.shead;
      const rr = Math.abs(gauss(this.rand)) * this.hsize[i] * 0.45;
      const a = this.rand() * 6.2832;
      this.sx[j] = x + rr * Math.cos(a);
      this.sy[j] = y + rr * Math.sin(a);
      this.sz[j] = gauss(this.rand) * 120;
      this.sage[j] = 0;
      this.slife[j] = STAR_LIFE * (0.6 + 0.8 * this.rand());
      this.shead = (this.shead + 1) % NEW_STAR_CAP;
      if (this.scount < NEW_STAR_CAP) this.scount++;
      this.starsBorn++;
    }
  }
  reset() {
    this.waves = [];
    this.hcount = this.hhead = this.scount = this.shead = 0;
    this.formed = this.starsBorn = 0;
  }
}
/** Fade envelope: quick rise, slow decay. */
export function envelope(age: number, life: number): number {
  if (age >= life) return 0;
  const rise = Math.min(1, age / 4);
  return rise * (1 - age / life);
}
