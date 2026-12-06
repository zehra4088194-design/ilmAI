import {
  G,
  MAX_BELTS,
  MAX_BODIES,
  ROCK_COLORS,
  SOFT,
  STAR,
  STEP,
  SWATCH,
  TRAIL_CAP,
  circularSpeed,
  radiusForMass,
  tangential,
  type BeltKind,
  type BodyKind,
  type SystemId,
} from "./constants.ts";
import {
  BROWN_LIMIT,
  BROWN_RADIUS,
  EVOLVING,
  SOLAR,
  SPECTRAL,
  classForSolar,
  fateFor,
  isRemnant,
  isStarForm,
  lifetimeMyr,
  remnantColor,
  remnantRadius,
  remnantSolar,
  stageAt,
  starColor,
  starRadius,
  type Form,
  type PlanetType,
  type SpectralClass,
} from "./stars.ts";

export type SimEvent =
  | { type: "merge"; x: number; y: number; mass: number; color: string; reduced: number }
  | { type: "nova"; x: number; y: number; mass: number; color: string; radius: number }
  | { type: "supernova"; x: number; y: number; mass: number; color: string; radius: number; remnant: "neutron" | "hole" }
  | { type: "stage"; id: number; x: number; y: number; form: Form; color: string };

export type Belt = {
  id: number;
  centerId: number;
  kind: BeltKind;
  n: number;
  ang: Float32Array;
  rad: Float32Array;
  size: Float32Array;
  omega: Float32Array;
};

export type Body = {
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  mass: number;
  radius: number;
  color: string;
  kind: BodyKind;
  /** What it is right now. Drives drawing and the info card. */
  form: Form;
  /** Spectral class letter while it is a star or a remnant's progenitor. */
  cls: string;
  planet: PlanetType | null;
  /** Age in Myr. Advances with the Epoch time-lapse. */
  age: number;
  /** Mass (M☉) the star was born with. Sets its lifetime and fate. */
  msMass: number;
  flash: number;
  trail: Float32Array;
  trailHead: number;
  trailLen: number;
};

export type SpawnOpts = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
  color: string;
  kind: BodyKind;
  form?: Form;
  cls?: string;
  planet?: PlanetType | null;
  age?: number;
  msMass?: number;
};

export type Stats = { supernova: number; nova: number; hole: number };

function inferForm(kind: BodyKind, mass: number): Form {
  if (kind === "rock") return "rock";
  if (mass >= 150000) return "hole";
  if (mass >= 40000) return "neutron";
  return "ms";
}

function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeRadius(b: Pick<Body, "form" | "mass" | "cls" | "msMass" | "age">): number {
  switch (b.form) {
    case "rock":
      return radiusForMass(b.mass);
    case "brown":
      return BROWN_RADIUS;
    case "wd":
    case "neutron":
    case "hole":
      return remnantRadius(b.form);
    default: {
      const solar = b.msMass;
      return starRadius(b.form, (b.cls || classForSolar(solar)) as SpectralClass, b.age / lifetimeMyr(solar), solar);
    }
  }
}

export class Engine {
  bodies: Body[] = [];
  events: SimEvent[] = [];
  trauma = 0;
  hitstop = 0;
  alpha = 1;
  acc = 0;
  pinId: number | null = null;
  pinX = 0;
  pinY = 0;
  heldVx = 0;
  heldVy = 0;
  belts: Belt[] = [];
  stats: Stats = { supernova: 0, nova: 0, hole: 0 };
  rng: () => number = mulberry(20260);
  private nextId = 1;
  private nextBeltId = 1;
  private colorCursor = 0;

  clear() {
    this.bodies = [];
    this.belts = [];
    this.stats = { supernova: 0, nova: 0, hole: 0 };
    this.events = [];
    this.trauma = 0;
    this.hitstop = 0;
    this.acc = 0;
    this.alpha = 1;
    this.pinId = null;
    this.colorCursor = 0;
  }

  nextColor(kind: BodyKind): string {
    if (kind === "star") return STAR;
    const color = ROCK_COLORS[this.colorCursor % ROCK_COLORS.length] ?? SWATCH.world;
    this.colorCursor += 1;
    return color;
  }

  peekColor(kind: BodyKind): string {
    if (kind === "star") return STAR;
    return ROCK_COLORS[this.colorCursor % ROCK_COLORS.length] ?? SWATCH.world;
  }

  /** Age new rocks inherit: the oldest star in the field, so a fresh planet is not older than its sun. */
  private ambientAge(): number {
    let age = 0;
    for (const b of this.bodies) if (isStarForm(b.form)) age = Math.max(age, b.age);
    return age;
  }

  spawn(opts: SpawnOpts): Body | null {
    if (this.bodies.length >= MAX_BODIES) return null;
    const form = opts.form ?? inferForm(opts.kind, opts.mass);
    const solar = opts.msMass ?? opts.mass / SOLAR;
    const evolving = EVOLVING.has(form);
    const cls = opts.cls ?? (isStarForm(form) && !isRemnant(form) ? classForSolar(solar) : "");
    let age = opts.age;
    if (age === undefined) {
      if (form === "ms") age = 0.45 * lifetimeMyr(solar);
      else if (form === "protostar") age = 0;
      else if (isRemnant(form)) age = 100;
      else age = this.ambientAge();
    }
    const body: Body = {
      id: this.nextId++,
      x: opts.x,
      y: opts.y,
      px: opts.x,
      py: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      ax: 0,
      ay: 0,
      mass: opts.mass,
      radius: 0,
      color: opts.color,
      kind: opts.kind,
      form,
      cls,
      planet: opts.planet ?? null,
      age,
      msMass: solar,
      flash: 0,
      trail: new Float32Array(TRAIL_CAP * 2),
      trailHead: 0,
      trailLen: 0,
    };
    body.radius = computeRadius(body);
    if (evolving) {
      body.color = starColor(form, cls as SpectralClass, age / lifetimeMyr(solar));
    }
    this.bodies.push(body);
    this.computeAccel();
    return body;
  }

  /** Spawn a multi-body system. Returns the bodies, or null when there is no room. */
  spawnSystem(id: SystemId, x: number, y: number, vx: number, vy: number): Body[] | null {
    const need = id === "binary" ? 2 : id === "triple" ? 3 : 9;
    if (this.bodies.length + need > MAX_BODIES) return null;
    const out: Body[] = [];
    const add = (cls: SpectralClass, px: number, py: number, svx: number, svy: number, mass = SPECTRAL[cls].solar * SOLAR) => {
      const b = this.spawn({
        x: px,
        y: py,
        vx: svx,
        vy: svy,
        mass,
        color: SPECTRAL[cls].color,
        kind: "star",
        form: "ms",
        cls,
      });
      if (b) out.push(b);
      return b;
    };
    const pair = (m1: number, m2: number, a: number) => {
      const rel = circularSpeed(m1, a, m2);
      const t = m1 + m2;
      return { v1: (-rel * m2) / t, v2: (rel * m1) / t };
    };
    if (id === "binary") {
      const m1 = SPECTRAL.G.solar * SOLAR;
      const m2 = SPECTRAL.K.solar * SOLAR;
      const a = 120;
      const v = pair(m1, m2, a);
      const t = m1 + m2;
      add("G", x - (a * m2) / t, y, vx, vy + v.v1, m1);
      add("K", x + (a * m1) / t, y, vx, vy + v.v2, m2);
    } else if (id === "triple") {
      const mK = SPECTRAL.K.solar * SOLAR;
      const mM = SPECTRAL.M.solar * SOLAR;
      const mG = SPECTRAL.G.solar * SOLAR;
      const mb = mK + mM;
      const a = 60;
      const R = 380;
      const inner = pair(mK, mM, a);
      const outer = pair(mb, mG, R);
      const tt = mb + mG;
      const bx = x - (R * mG) / tt;
      const bvy = vy + outer.v1;
      add("K", bx - (a * mM) / mb, y, vx, bvy + inner.v1);
      add("M", bx + (a * mK) / mb, y, vx, bvy + inner.v2);
      add("G", x + (R * mb) / tt, y, vx, vy + outer.v2);
    } else {
      const classes: SpectralClass[] = ["M", "M", "M", "M", "M", "K", "K", "G", "F"];
      let total = 0;
      const placed: Array<{ x: number; y: number; rad: number }> = [];
      const picks = classes.map((cls) => {
        const m = SPECTRAL[cls].solar * SOLAR;
        total += m;
        const rad = SPECTRAL[cls].radius;
        let r = 0;
        let a = 0;
        for (let tries = 0; tries < 40; tries++) {
          r = 240 + this.rng() * 200;
          a = this.rng() * Math.PI * 2;
          const cx = Math.cos(a) * r;
          const cy = Math.sin(a) * r;
          if (placed.every((q) => Math.hypot(q.x - cx, q.y - cy) > q.rad + rad + 60)) break;
        }
        placed.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, rad });
        return { cls, m, r, a };
      });
      picks.sort((p, q) => p.r - q.r);
      let enclosed = 0;
      let px = 0;
      let py = 0;
      let pm = 0;
      const made: Array<{ cls: SpectralClass; m: number; x: number; y: number; vx: number; vy: number }> = [];
      for (const p of picks) {
        enclosed += p.m;
        const dx = Math.cos(p.a) * p.r;
        const dy = Math.sin(p.a) * p.r;
        const speed = circularSpeed(enclosed + total * 0.8, p.r) * 0.85;
        const dir = 1;
        const v = tangential(dx, dy, speed * dir);
        made.push({ cls: p.cls, m: p.m, x: dx, y: dy, vx: v.vx, vy: v.vy });
        px += v.vx * p.m;
        py += v.vy * p.m;
        pm += p.m;
      }
      for (const m of made) {
        add(m.cls, x + m.x, y + m.y, vx + m.vx - px / pm, vy + m.vy - py / pm, m.m);
      }
    }
    return out;
  }

  /** Ring of rubble around the star nearest (x, y). Cosmetic: particles do not pull on anything. */
  spawnBelt(kind: BeltKind, x: number, y: number): "ok" | "no-star" | "full" {
    if (this.belts.length >= MAX_BELTS) return "full";
    let star: Body | null = null;
    let best = Infinity;
    for (const b of this.bodies) {
      if (!isStarForm(b.form)) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < best) {
        best = d;
        star = b;
      }
    }
    if (!star) return "no-star";
    const r = Math.max(star.radius * 1.5 + 30, best);
    const width = r * (kind === "kuiper" ? 0.2 : 0.12);
    const n = kind === "kuiper" ? 150 : 110;
    const belt: Belt = {
      id: this.nextBeltId++,
      centerId: star.id,
      kind,
      n,
      ang: new Float32Array(n),
      rad: new Float32Array(n),
      size: new Float32Array(n),
      omega: new Float32Array(n),
    };
    for (let i = 0; i < n; i++) {
      belt.ang[i] = this.rng() * Math.PI * 2;
      belt.rad[i] = r - width / 2 + this.rng() * width;
      belt.size[i] = (kind === "kuiper" ? 0.9 : 0.7) + this.rng() * (kind === "kuiper" ? 1.6 : 1.3);
    }
    this.belts.push(belt);
    this.syncBelts();
    return "ok";
  }

  /** Recompute belt orbital rates; drop particles a swollen star has swallowed; re-home orphans. */
  syncBelts() {
    for (let k = this.belts.length - 1; k >= 0; k--) {
      const belt = this.belts[k]!;
      let center = this.bodies.find((b) => b.id === belt.centerId) ?? null;
      if (!center) {
        let best = Infinity;
        for (const b of this.bodies) {
          if (!isStarForm(b.form)) continue;
          const d = Math.hypot(b.x, b.y);
          if (d < best) {
            best = d;
            center = b;
          }
        }
        if (!center) {
          this.belts.splice(k, 1);
          continue;
        }
        belt.centerId = center.id;
      }
      for (let i = 0; i < belt.n; i++) {
        if (belt.size[i]! <= 0) continue;
        const r = belt.rad[i]!;
        if (r < center.radius * 0.95) {
          belt.size[i] = 0;
          continue;
        }
        belt.omega[i] = circularSpeed(center.mass, r) / r;
      }
    }
  }

  private advanceBelts(dt: number) {
    for (const belt of this.belts) {
      for (let i = 0; i < belt.n; i++) belt.ang[i] = belt.ang[i]! + belt.omega[i]! * dt;
    }
  }

  /** Advance stellar evolution by `dMyr` million years. Safe to call with huge jumps. */
  evolve(dMyr: number) {
    if (!(dMyr > 0)) return;
    let changed = false;
    for (const body of [...this.bodies]) {
      body.age += dMyr;
      if (!EVOLVING.has(body.form)) continue;
      const life = lifetimeMyr(body.msMass);
      const frac = body.age / life;
      const stage = stageAt(frac, body.msMass);
      if (stage === "end") {
        this.endOfLife(body);
        changed = true;
        continue;
      }
      if (stage !== body.form) {
        body.form = stage;
        if (stage === "giant" || stage === "supergiant") {
          this.events.push({ type: "stage", id: body.id, x: body.x, y: body.y, form: stage, color: body.color });
        }
      }
      const cls = (body.cls || classForSolar(body.msMass)) as SpectralClass;
      body.radius = starRadius(body.form, cls, frac, body.msMass);
      body.color = starColor(body.form, cls, frac);
      if (body.form !== "ms") changed = true;
    }
    if (changed) this.syncBelts();
  }

  private endOfLife(body: Body) {
    const fate = fateFor(body.msMass);
    const target = remnantSolar(body.msMass) * SOLAR;
    const lost = Math.max(0, body.mass - target);
    const radius = body.radius;
    const color = body.color;
    body.mass = Math.min(body.mass, target);
    body.form = fate;
    body.color = remnantColor(fate);
    body.radius = remnantRadius(fate);
    body.flash = 0.4;
    body.trailLen = 0;
    body.trailHead = 0;
    if (fate === "wd") {
      this.stats.nova += 1;
      this.events.push({ type: "nova", x: body.x, y: body.y, mass: lost, color, radius });
    } else {
      this.stats.supernova += 1;
      if (fate === "hole") this.stats.hole += 1;
      this.events.push({ type: "supernova", x: body.x, y: body.y, mass: lost, color, radius, remnant: fate });
      this.trauma = 1;
      this.hitstop = Math.max(this.hitstop, 0.09);
      for (const other of this.bodies) {
        if (other === body || other.id === this.pinId) continue;
        const dx = other.x - body.x;
        const dy = other.y - body.y;
        const d = Math.hypot(dx, dy) || 1;
        const kick = 170 * Math.exp(-d / 260);
        other.vx += (dx / d) * kick;
        other.vy += (dy / d) * kick;
      }
    }
    this.computeAccel();
  }

  /** Stable showcase: a star, an inner world, and a giant with a moon. */
  seed() {
    this.clear();
    const star = this.spawn({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      mass: 18000,
      color: STAR,
      kind: "star",
    });
    if (!star) return;
    this.placeOrbit(star, 150, 0.45, 320, SWATCH.world);
    const giant = this.placeOrbit(star, 340, 2.5, 2400, SWATCH.giant);
    if (giant) this.placeOrbit(giant, 40, 0.7, 30, SWATCH.moon);
    this.killDrift();
    this.computeAccel();
    for (let i = 0; i < 300; i++) this.advance(STEP);
    this.events = [];
    this.trauma = 0;
    this.hitstop = 0;
    for (const body of this.bodies) {
      body.flash = 0;
      body.px = body.x;
      body.py = body.y;
    }
  }

  pick(x: number, y: number, zoom: number): Body | null {
    const slop = 12 / Math.max(zoom, 0.25);
    let best: Body | null = null;
    for (const body of this.bodies) {
      const reach = Math.max(body.radius, slop);
      if (Math.hypot(body.x - x, body.y - y) <= reach) {
        if (!best || body.radius < best.radius) best = body;
      }
    }
    return best;
  }

  beginHold(id: number) {
    const body = this.bodies.find((candidate) => candidate.id === id);
    if (!body) return;
    this.pinId = id;
    this.pinX = body.x;
    this.pinY = body.y;
    this.heldVx = body.vx;
    this.heldVy = body.vy;
    body.vx = 0;
    body.vy = 0;
    body.px = body.x;
    body.py = body.y;
  }

  endHold(moved: boolean, vx: number, vy: number) {
    const body = this.bodies.find((candidate) => candidate.id === this.pinId);
    this.pinId = null;
    if (!body) return;
    if (moved) {
      body.vx = vx;
      body.vy = vy;
    } else {
      body.vx = this.heldVx;
      body.vy = this.heldVy;
    }
  }

  remove(id: number) {
    const before = this.bodies.length;
    this.bodies = this.bodies.filter((body) => body.id !== id);
    if (this.pinId === id) this.pinId = null;
    if (this.bodies.length !== before) {
      this.computeAccel();
      this.syncBelts();
    }
  }

  /** `epoch` is stellar time-lapse in Myr per simulated second (0 = frozen ages). */
  frame(realDt: number, timeScale: number, epoch = 0): SimEvent[] {
    this.events = [];
    this.trauma *= Math.exp(-3.4 * realDt);
    for (const body of this.bodies) body.flash = Math.max(0, body.flash - realDt);
    if (this.hitstop > 0) {
      this.hitstop -= realDt;
      this.alpha = 1;
      return this.events;
    }
    if (timeScale <= 0) {
      this.alpha = 1;
      return this.events;
    }
    const sim = Math.min(0.28, Math.min(0.05, realDt) * timeScale);
    if (epoch > 0) this.evolve(sim * epoch);
    this.acc += sim;
    let steps = 0;
    while (this.acc >= STEP && steps < 36) {
      this.advance(STEP);
      this.acc -= STEP;
      steps += 1;
    }
    if (steps >= 36) this.acc = 0;
    this.alpha = STEP > 0 ? this.acc / STEP : 1;
    return this.events;
  }

  advance(dt: number) {
    for (const body of this.bodies) {
      body.px = body.x;
      body.py = body.y;
    }
    this.integrateAdaptive(dt, 0);
    this.advanceBelts(dt);
    this.sampleTrails();
  }

  private placeOrbit(parent: Body, radius: number, angle: number, mass: number, color: string) {
    const dx = Math.cos(angle) * radius;
    const dy = Math.sin(angle) * radius;
    const body = this.spawn({
      x: parent.x + dx,
      y: parent.y + dy,
      vx: parent.vx,
      vy: parent.vy,
      mass,
      color,
      kind: "rock",
    });
    if (!body) return null;
    const speed = circularSpeed(parent.mass, radius, mass);
    const vel = tangential(dx, dy, speed);
    body.vx += vel.vx;
    body.vy += vel.vy;
    return body;
  }

  private killDrift() {
    let px = 0;
    let py = 0;
    let mass = 0;
    for (const body of this.bodies) {
      px += body.vx * body.mass;
      py += body.vy * body.mass;
      mass += body.mass;
    }
    if (mass <= 0) return;
    const dvx = px / mass;
    const dvy = py / mass;
    for (const body of this.bodies) {
      body.vx -= dvx;
      body.vy -= dvy;
    }
  }

  private integrateAdaptive(dt: number, depth: number) {
    let maxSpeed = 0;
    let minRadius = 12;
    for (const body of this.bodies) {
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > maxSpeed) maxSpeed = speed;
      if (body.radius < minRadius) minRadius = body.radius;
    }
    if (depth < 5 && maxSpeed * dt > minRadius * 0.45) {
      this.integrateAdaptive(dt * 0.5, depth + 1);
      this.integrateAdaptive(dt * 0.5, depth + 1);
      return;
    }
    this.verlet(dt);
  }

  private verlet(dt: number) {
    const pin = this.pinId;
    for (const body of this.bodies) {
      if (body.id === pin) {
        body.vx = 0;
        body.vy = 0;
        continue;
      }
      body.vx += body.ax * dt * 0.5;
      body.vy += body.ay * dt * 0.5;
    }
    for (const body of this.bodies) {
      if (body.id === pin) continue;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
    }
    this.snapPin();
    this.computeAccel();
    for (const body of this.bodies) {
      if (body.id === this.pinId) {
        body.vx = 0;
        body.vy = 0;
        continue;
      }
      body.vx += body.ax * dt * 0.5;
      body.vy += body.ay * dt * 0.5;
    }
    this.resolveMerges();
    this.snapPin();
    this.bodies = this.bodies.filter(
      (body) =>
        Number.isFinite(body.x) &&
        Number.isFinite(body.y) &&
        Number.isFinite(body.vx) &&
        Number.isFinite(body.vy),
    );
  }

  private snapPin() {
    if (this.pinId == null) return;
    const body = this.bodies.find((candidate) => candidate.id === this.pinId);
    if (!body) {
      this.pinId = null;
      return;
    }
    body.x = this.pinX;
    body.y = this.pinY;
    body.vx = 0;
    body.vy = 0;
  }

  private computeAccel() {
    const soft2 = SOFT * SOFT;
    for (const body of this.bodies) {
      body.ax = 0;
      body.ay = 0;
    }
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist2 = dx * dx + dy * dy + soft2;
        const inv = 1 / Math.sqrt(dist2);
        const g = G * inv * inv * inv;
        a.ax += g * b.mass * dx;
        a.ay += g * b.mass * dy;
        b.ax -= g * a.mass * dx;
        b.ay -= g * a.mass * dy;
      }
    }
  }

  private resolveMerges() {
    for (let guard = 0; guard < 12; guard++) {
      let merged = false;
      for (let i = 0; i < this.bodies.length && !merged; i++) {
        const a = this.bodies[i]!;
        for (let j = i + 1; j < this.bodies.length; j++) {
          const b = this.bodies[j]!;
          if (Math.hypot(b.x - a.x, b.y - a.y) < a.radius + b.radius) {
            this.mergePair(a, b);
            merged = true;
            break;
          }
        }
      }
      if (!merged) break;
    }
  }

  private setRemnant(body: Body, form: "wd" | "neutron" | "hole") {
    body.form = form;
    body.kind = "star";
    body.color = remnantColor(form);
    body.cls = "";
  }

  /** Decide what a merged body is. Must run before `keep.mass` is overwritten. */
  private mergeIdentity(keep: Body, drop: Body, mass: number) {
    const any = (form: Form) => keep.form === form || drop.form === form;
    if (any("hole")) {
      this.setRemnant(keep, "hole");
    } else if (any("neutron")) {
      this.setRemnant(keep, mass >= 150000 ? "hole" : "neutron");
    } else if (keep.form === "wd") {
      this.setRemnant(keep, mass >= 1.4 * SOLAR ? "neutron" : "wd");
    } else if (keep.kind === "star") {
      const young = (f: Form) => f === "ms" || f === "protostar";
      if (young(keep.form)) {
        const fa = keep.age / lifetimeMyr(keep.msMass);
        const fb = young(drop.form) ? drop.age / lifetimeMyr(drop.msMass) : fa;
        const frac = (fa * keep.mass + fb * drop.mass) / mass;
        keep.msMass = mass / SOLAR;
        keep.cls = classForSolar(keep.msMass);
        keep.age = frac * lifetimeMyr(keep.msMass);
        const stage = stageAt(frac, keep.msMass);
        if (stage === "ms" || stage === "protostar") keep.form = stage;
        keep.color = starColor(keep.form, keep.cls as SpectralClass, frac);
      }
    } else if (keep.form === "brown" ? mass >= BROWN_LIMIT : mass >= 9000) {
      keep.kind = "star";
      keep.form = "ms";
      keep.planet = null;
      keep.msMass = mass / SOLAR;
      keep.cls = classForSolar(keep.msMass);
      keep.age = 0.3 * lifetimeMyr(keep.msMass);
      keep.color = starColor("ms", keep.cls as SpectralClass, 0.3);
    }
  }

  private mergePair(a: Body, b: Body) {
    const massA = a.mass;
    const massB = b.mass;
    const mass = massA + massB;
    const reduced = (massA * massB) / mass;
    let keep = massA >= massB ? a : b;
    let drop = keep === a ? b : a;
    if (keep.kind !== "star" && drop.kind === "star") [keep, drop] = [drop, keep];
    this.mergeIdentity(keep, drop, mass);
    keep.x = (a.x * massA + b.x * massB) / mass;
    keep.y = (a.y * massA + b.y * massB) / mass;
    keep.vx = (a.vx * massA + b.vx * massB) / mass;
    keep.vy = (a.vy * massA + b.vy * massB) / mass;
    keep.mass = mass;
    keep.radius = computeRadius(keep);
    keep.px = keep.x;
    keep.py = keep.y;
    keep.flash = 0.18;
    keep.trailLen = 0;
    keep.trailHead = 0;
    if (this.pinId === drop.id) this.pinId = null;
    if (this.pinId === keep.id) {
      keep.x = this.pinX;
      keep.y = this.pinY;
      keep.vx = 0;
      keep.vy = 0;
    }
    this.bodies = this.bodies.filter((body) => body !== drop);
    this.syncBelts();
    this.events.push({
      type: "merge",
      x: keep.x,
      y: keep.y,
      mass,
      color: keep.color,
      reduced,
    });
    if (reduced > 50) {
      this.trauma = Math.min(1, this.trauma + Math.min(0.7, reduced / 1600));
      this.hitstop = Math.min(0.055, this.hitstop + Math.min(0.04, reduced / 9000));
    }
  }

  private sampleTrails() {
    const min2 = 2.1 * 2.1;
    for (const body of this.bodies) {
      if (body.id === this.pinId) continue;
      if (body.trailLen > 0) {
        const last = (body.trailHead - 1 + TRAIL_CAP) % TRAIL_CAP;
        const lx = body.trail[last * 2] ?? 0;
        const ly = body.trail[last * 2 + 1] ?? 0;
        const dx = body.x - lx;
        const dy = body.y - ly;
        if (dx * dx + dy * dy < min2) continue;
      }
      const index = body.trailHead;
      body.trail[index * 2] = body.x;
      body.trail[index * 2 + 1] = body.y;
      body.trailHead = (index + 1) % TRAIL_CAP;
      if (body.trailLen < TRAIL_CAP) body.trailLen += 1;
    }
  }
}

export function renderPosition(body: Body, alpha: number) {
  return {
    x: body.px + (body.x - body.px) * alpha,
    y: body.py + (body.y - body.py) * alpha,
  };
}

export type Guide = {
  cx: number;
  cy: number;
  r: number;
  label: "Drop" | "Fall" | "Orbit" | "Ellipse" | "Escape";
  attractorId: number;
};

export function orbitGuide(
  x: number,
  y: number,
  vx: number,
  vy: number,
  mass: number,
  bodies: Body[],
  ignoreId: number | null,
): Guide | null {
  let best: Body | null = null;
  let bestA = 0;
  let bestR = 0;
  for (const body of bodies) {
    if (body.id === ignoreId) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const r = Math.hypot(dx, dy);
    if (r < body.radius * 0.85) continue;
    const pull = (G * body.mass) / (r * r + SOFT * SOFT);
    if (pull > bestA) {
      bestA = pull;
      best = body;
      bestR = r;
    }
  }
  if (!best || bestA < 10) return null;
  const vCirc = circularSpeed(best.mass, bestR, mass);
  const speed = Math.hypot(vx, vy);
  let label: Guide["label"] = "Drop";
  if (speed >= vCirc * Math.SQRT2) label = "Escape";
  else if (speed >= vCirc * 1.12) label = "Ellipse";
  else if (speed >= vCirc * 0.88) label = "Orbit";
  else if (speed >= vCirc * 0.38) label = "Fall";
  return { cx: best.x, cy: best.y, r: bestR, label, attractorId: best.id };
}
