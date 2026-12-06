import { BONE, CORAL, INK, MUTED, STAR, SWATCH, TRAIL_CAP } from "./constants.ts";
import { renderPosition, type Belt, type Body, type Guide } from "./engine.ts";
import { SPECTRAL, type SpectralClass } from "./stars.ts";

export type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  r: number;
};

export type Ring = {
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  radius: number;
};

/** Real-time visual effect. `radius` is world px. */
export type Shell = {
  kind: "nebula" | "shock";
  x: number;
  y: number;
  t: number;
  life: number;
  color: string;
  radius: number;
  seed: number;
};

import { drawFabric, fabricState } from "./fabric";

export type Fx = { belts: Belt[]; shells: Shell[]; selectedId: number | null; flash: number };

export type Dust = { x: number; y: number; r: number; a: number; warm: boolean };

export type Camera = { x: number; y: number; zoom: number };

export type AimDraw = {
  originX: number;
  originY: number;
  currX: number;
  currY: number;
  radius: number;
  color: string;
  guide: Guide | null;
};

const LABEL_COLOR: Record<Guide["label"], string> = {
  Orbit: STAR,
  Ellipse: BONE,
  Fall: SWATCH.moon,
  Escape: CORAL,
  Drop: MUTED,
};

export function makeDust(count = 160): Dust[] {
  const dust: Dust[] = [];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.55) * 2200;
    dust.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      r: rand() < 0.08 ? 1.7 : 0.4 + rand() * 1.05,
      a: 0.18 + rand() * 0.5,
      warm: rand() < 0.16,
    });
  }
  return dust;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  const num = Number.parseInt(value, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mix(hex: string, toward: number, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const m = (channel: number) => Math.round(channel + (toward - channel) * amount);
  return `rgb(${m(r)} ${m(g)} ${m(b)})`;
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  camera: Camera,
  bodies: Body[],
  alpha: number,
  trails: boolean,
  motion: boolean,
  simTime: number,
  trauma: number,
  dust: Dust[],
  sparks: Spark[],
  rings: Ring[],
  aim: AimDraw | null,
  fx?: Fx,
) {
  const shake = motion ? trauma * trauma : 0;
  const ox = shake * 16 * Math.sin(simTime * 37.2);
  const oy = shake * 12 * Math.sin(simTime * 28.7 + 1.2);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, width, height);

  const toScreen = (x: number, y: number) => ({
    x: (x - camera.x) * camera.zoom + width / 2 + ox,
    y: (y - camera.y) * camera.zoom + height / 2 + oy,
  });

  for (const star of dust) {
    const p = toScreen(star.x, star.y);
    if (p.x < -8 || p.y < -8 || p.x > width + 8 || p.y > height + 8) continue;
    ctx.globalAlpha = star.a;
    ctx.fillStyle = star.warm ? STAR : BONE;
    ctx.beginPath();
    ctx.arc(p.x, p.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (fabricState.on) drawFabric(ctx, width, height, camera.zoom, bodies, toScreen); // [merge:fabric]

  if (trails) drawTrails(ctx, bodies, toScreen, camera.zoom);

  if (fx) {
    drawBelts(ctx, fx.belts, bodies, alpha, toScreen, camera.zoom, width, height);
    for (const shell of fx.shells) if (shell.kind === "nebula") drawNebula(ctx, shell, toScreen, camera.zoom);
  }

  const ordered = [...bodies].sort((a, b) => b.radius - a.radius);
  for (const body of ordered) {
    const pos = renderPosition(body, alpha);
    const p = toScreen(pos.x, pos.y);
    drawBody(ctx, body, p.x, p.y, camera.zoom, motion, simTime);
    if (fx && fx.selectedId === body.id) drawSelection(ctx, p.x, p.y, Math.max(body.radius * camera.zoom, 6), simTime);
  }

  if (fx) {
    for (const shell of fx.shells) if (shell.kind === "shock") drawShock(ctx, shell, toScreen, camera.zoom);
    if (fx.flash > 0.01) {
      ctx.globalAlpha = Math.min(0.85, fx.flash);
      ctx.fillStyle = "#fff8ee";
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
  }

  for (const spark of sparks) {
    const p = toScreen(spark.x, spark.y);
    ctx.globalAlpha = Math.max(0, spark.life / spark.max);
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, spark.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const ring of rings) {
    const p = toScreen(ring.x, ring.y);
    const t = 1 - ring.life / ring.max;
    ctx.globalAlpha = (1 - t) * 0.7;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ring.radius * camera.zoom * (0.6 + t * 1.8), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  if (aim) drawAim(ctx, aim, toScreen, camera.zoom);

  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.28,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72,
  );
  vignette.addColorStop(0, "rgba(7,9,12,0)");
  vignette.addColorStop(1, "rgba(7,9,12,0.62)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

function drawTrails(
  ctx: CanvasRenderingContext2D,
  bodies: Body[],
  toScreen: (x: number, y: number) => { x: number; y: number },
  zoom: number,
) {
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.15, 1.35 * Math.min(zoom, 1.4));
  for (const body of bodies) {
    if (body.trailLen < 2) continue;
    const [r, g, b] = hexToRgb(body.color);
    const start = (body.trailHead - body.trailLen + TRAIL_CAP) % TRAIL_CAP;
    for (let k = 1; k < body.trailLen; k++) {
      const i0 = (start + k - 1) % TRAIL_CAP;
      const i1 = (start + k) % TRAIL_CAP;
      const x0 = body.trail[i0 * 2] ?? 0;
      const y0 = body.trail[i0 * 2 + 1] ?? 0;
      const x1 = body.trail[i1 * 2] ?? 0;
      const y1 = body.trail[i1 * 2 + 1] ?? 0;
      const dx = x1 - x0;
      const dy = y1 - y0;
      if (dx * dx + dy * dy > 70 * 70) continue;
      const p0 = toScreen(x0, y0);
      const p1 = toScreen(x1, y1);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(k / body.trailLen) * 0.62})`;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function drawSelection(ctx: CanvasRenderingContext2D, sx: number, sy: number, r: number, t: number) {
  ctx.save();
  ctx.strokeStyle = BONE;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 5]);
  ctx.lineDashOffset = -t * 12;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBelts(
  ctx: CanvasRenderingContext2D,
  belts: Belt[],
  bodies: Body[],
  alpha: number,
  toScreen: (x: number, y: number) => { x: number; y: number },
  zoom: number,
  width: number,
  height: number,
) {
  for (const belt of belts) {
    const center = bodies.find((b) => b.id === belt.centerId);
    if (!center) continue;
    const pos = renderPosition(center, alpha);
    const c = toScreen(pos.x, pos.y);
    ctx.fillStyle = belt.kind === "kuiper" ? "#9fc4d6" : "#b3a58f";
    ctx.globalAlpha = belt.kind === "kuiper" ? 0.62 : 0.78;
    for (let i = 0; i < belt.n; i++) {
      const size = belt.size[i]!;
      if (size <= 0) continue;
      const a = belt.ang[i]!;
      const r = belt.rad[i]! * zoom;
      const x = c.x + Math.cos(a) * r;
      const y = c.y + Math.sin(a) * r;
      if (x < -4 || y < -4 || x > width + 4 || y > height + 4) continue;
      const d = Math.max(1, size * Math.min(1.4, Math.max(0.7, zoom)));
      ctx.fillRect(x - d / 2, y - d / 2, d, d);
    }
  }
  ctx.globalAlpha = 1;
}

/** Expanding planetary-nebula shell: soft body, bright rim, a few filaments. */
function drawNebula(
  ctx: CanvasRenderingContext2D,
  shell: Shell,
  toScreen: (x: number, y: number) => { x: number; y: number },
  zoom: number,
) {
  const p = toScreen(shell.x, shell.y);
  const grow = 1 - Math.exp(-shell.t * 0.7);
  const R = Math.max(4, shell.radius * zoom * grow);
  const fade = Math.min(1, shell.t / 0.5) * Math.max(0, 1 - Math.pow(shell.t / shell.life, 2));
  if (fade <= 0.01) return;
  const teal = "#7fe3d0";
  const pink = "#ff86b8";
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const body = ctx.createRadialGradient(p.x, p.y, R * 0.35, p.x, p.y, R);
  body.addColorStop(0, rgba(teal, 0));
  body.addColorStop(0.72, rgba(teal, 0.2 * fade));
  body.addColorStop(0.93, rgba(pink, 0.5 * fade));
  body.addColorStop(1, rgba(pink, 0));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const a0 = shell.seed * 6.28 + i * 0.9 + shell.t * 0.05;
    ctx.strokeStyle = rgba(i % 2 ? teal : pink, 0.5 * fade);
    ctx.lineWidth = Math.max(1, 1.2 + (i % 3) * 0.6);
    ctx.beginPath();
    ctx.arc(p.x, p.y, R * (0.82 + (i % 4) * 0.045), a0, a0 + 0.55 + (i % 3) * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Supernova blast: bright thick front, a slower warm echo, and a hot inner wash. */
function drawShock(
  ctx: CanvasRenderingContext2D,
  shell: Shell,
  toScreen: (x: number, y: number) => { x: number; y: number },
  zoom: number,
) {
  const p = toScreen(shell.x, shell.y);
  const k = shell.t / shell.life;
  if (k >= 1) return;
  const fade = 1 - k;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const front = (shell.radius * 0.35 + shell.t * shell.radius * 0.9) * zoom;
  const width = Math.max(10, 46 * zoom);
  const g = ctx.createRadialGradient(p.x, p.y, Math.max(0, front - width), p.x, p.y, front + width * 0.35);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.75, rgba(shell.color, 0.5 * fade));
  g.addColorStop(0.92, `rgba(255,248,230,${0.9 * fade})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, front + width * 0.35, 0, Math.PI * 2);
  ctx.fill();
  const echo = front * 0.62;
  ctx.strokeStyle = rgba("#ff9a55", 0.55 * fade);
  ctx.lineWidth = Math.max(2, 7 * zoom);
  ctx.beginPath();
  ctx.arc(p.x, p.y, echo, 0, Math.PI * 2);
  ctx.stroke();
  const wash = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, echo);
  wash.addColorStop(0, `rgba(255,240,210,${0.4 * fade * fade})`);
  wash.addColorStop(1, "rgba(255,160,80,0)");
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(p.x, p.y, echo, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function glowDisc(ctx: CanvasRenderingContext2D, sx: number, sy: number, r: number, reach: number, color: string, strength: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const glow = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * reach);
  glow.addColorStop(0, rgba(color, strength));
  glow.addColorStop(0.45, rgba(color, strength * 0.28));
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * reach, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function sphere(ctx: CanvasRenderingContext2D, r: number, col: string, lit: number) {
  const gradient = ctx.createRadialGradient(-r * 0.34, -r * 0.38, r * 0.12, 0, 0, r);
  gradient.addColorStop(0, mix(col, 255, lit));
  gradient.addColorStop(0.55, col);
  gradient.addColorStop(1, mix(col, 0, 0.45));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Surface detail for planet types, drawn unrotated and clipped to the disc. */
function planetDetail(ctx: CanvasRenderingContext2D, body: Body, r: number, simTime: number) {
  if (r < 5) return;
  const kind = body.planet;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  if (kind === "gas") {
    const bands = ["rgba(120,70,40,0.34)", "rgba(255,235,200,0.22)", "rgba(120,70,40,0.28)", "rgba(255,235,200,0.18)"];
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i]!;
      const y = -r * 0.7 + i * r * 0.42;
      ctx.fillRect(-r, y, r * 2, r * 0.2);
    }
  } else if (kind === "ocean") {
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-r * 0.2 + i * r * 0.18, -r * 0.5 + i * r * 0.5, r * (0.5 + i * 0.1), 0.2 + i, 1.1 + i);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(90,170,90,0.55)";
    ctx.beginPath();
    ctx.ellipse(r * 0.25, r * 0.15, r * 0.3, r * 0.2, 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "ice") {
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(-r, -r * 0.2, r * 2, r * 0.25);
    ctx.fillStyle = "rgba(40,110,140,0.22)";
    ctx.fillRect(-r, r * 0.35, r * 2, r * 0.2);
  } else if (kind === "dwarf" || kind === "rocky" || kind === "moon") {
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    const spots = kind === "dwarf" ? 3 : 4;
    for (let i = 0; i < spots; i++) {
      ctx.beginPath();
      ctx.arc(Math.cos(i * 2.4 + body.id) * r * 0.5, Math.sin(i * 2.4 + body.id) * r * 0.5, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  if (kind === "ocean" && r > 6) {
    ctx.strokeStyle = "rgba(160,215,255,0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  void simTime;
}

function drawBody(
  ctx: CanvasRenderingContext2D,
  body: Body,
  sx: number,
  sy: number,
  zoom: number,
  motion: boolean,
  simTime: number,
) {
  const base = Math.max(1.4, body.radius * zoom);
  const form = body.form;
  const breathe = form === "giant" || form === "supergiant" ? 0.05 : form === "protostar" ? 0.06 : 0.035;
  const pulse = body.kind === "star" && motion ? 1 + Math.sin(simTime * (form === "protostar" ? 3.1 : 1.8)) * breathe : 1;
  const r = base * pulse;

  const hole = form === "hole";
  const neutron = form === "neutron";
  const comet = form === "rock" && body.planet === "comet";
  const col = comet ? "#bfe6ff" : body.color;
  if (hole || neutron) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * (hole ? 4 : 6));
    halo.addColorStop(0, hole ? "rgba(255,170,80,0.35)" : "rgba(150,200,255,0.7)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, r * (hole ? 4 : 6), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hole ? "rgba(255,180,90,0.85)" : "rgba(170,215,255,0.6)";
    ctx.lineWidth = hole ? Math.max(2, r * 0.35) : 1.5;
    ctx.beginPath();
    if (hole) {
      ctx.ellipse(sx, sy, r * 2.3, r * 0.75, -0.35, 0, Math.PI * 2);
    } else {
      const a = simTime * 6;
      const len = r * 9;
      ctx.moveTo(sx - Math.cos(a) * len, sy - Math.sin(a) * len);
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = hole ? "#000" : "#eaf4ff";
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    if (hole) {
      ctx.strokeStyle = "rgba(227,164,69,0.8)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (body.flash > 0) flashDisc(ctx, sx, sy, r, body.flash);
    return;
  }

  if (form === "wd") {
    glowDisc(ctx, sx, sy, r, 7, "#cfe0ff", 0.55);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle = "rgba(225,238,255,0.55)";
    ctx.lineWidth = 1;
    const len = r * 3.2 * (1 + (motion ? Math.sin(simTime * 2.4) * 0.12 : 0));
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(len, 0);
    ctx.moveTo(0, -len);
    ctx.lineTo(0, len);
    ctx.stroke();
    ctx.fillStyle = "#f4f8ff";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (body.flash > 0) flashDisc(ctx, sx, sy, r, body.flash);
    return;
  }

  if (comet && Math.hypot(body.vx, body.vy) > 5) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.atan2(body.vy, body.vx) + Math.PI);
    const len = r * 16;
    const tail = ctx.createLinearGradient(0, 0, len, 0);
    tail.addColorStop(0, "rgba(160,215,255,0.6)");
    tail.addColorStop(1, "rgba(160,215,255,0)");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, r);
    ctx.fill();
    ctx.restore();
  }

  if (form === "protostar") {
    glowDisc(ctx, sx, sy, r, 3.8, "#ff7a3a", 0.42);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle = "rgba(255,170,110,0.5)";
    ctx.lineWidth = Math.max(1.2, r * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.1, r * 0.55, -0.5, 0, Math.PI * 2);
    ctx.stroke();
    const jet = ctx.createLinearGradient(0, -r * 5, 0, r * 5);
    jet.addColorStop(0, "rgba(150,200,255,0)");
    jet.addColorStop(0.5, "rgba(190,225,255,0.38)");
    jet.addColorStop(1, "rgba(150,200,255,0)");
    ctx.rotate(-0.5 + Math.PI / 2);
    ctx.fillStyle = jet;
    ctx.fillRect(-r * 0.14, -r * 5, r * 0.28, r * 10);
    ctx.restore();
  } else if (body.kind === "star") {
    const cls = (body.cls || "G") as SpectralClass;
    const spec = SPECTRAL[cls] ?? SPECTRAL.G;
    const giant = form === "giant" || form === "supergiant";
    glowDisc(ctx, sx, sy, r, giant ? 2.3 : spec.glow, col, giant ? 0.42 : 0.5);
  } else if (form === "brown") {
    glowDisc(ctx, sx, sy, r, 2.6, "#c0524a", 0.22);
  }

  ctx.save();
  ctx.translate(sx, sy);
  const speed = Math.hypot(body.vx, body.vy);
  if (motion && speed > 40 && body.kind !== "star") {
    ctx.rotate(Math.atan2(body.vy, body.vx));
    const stretch = 1 + Math.min(0.16, speed / 1600);
    ctx.scale(stretch, 1 / Math.sqrt(stretch));
  }
  sphere(ctx, r, col, body.kind === "star" ? 0.72 : 0.48);
  if (body.kind === "star" && (form === "giant" || form === "supergiant") && r > 14) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "rgba(90,20,10,0.22)";
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7 + simTime * 0.12;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.5, Math.sin(a * 1.3) * r * 0.5, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (form === "brown" && r > 5) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "rgba(30,10,20,0.35)";
    ctx.fillRect(-r, -r * 0.35, r * 2, r * 0.22);
    ctx.fillRect(-r, r * 0.15, r * 2, r * 0.18);
    ctx.restore();
  }
  ctx.restore();

  if (body.kind === "rock" && form === "rock") {
    ctx.save();
    ctx.translate(sx, sy);
    planetDetail(ctx, body, r, simTime);
    const ringed = body.planet === "gas" || (body.planet == null && body.mass >= 1500);
    if (ringed) {
      ctx.strokeStyle = mix(body.color, 255, 0.5);
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = Math.max(1, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.5, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (body.planet === "ice" && r > 5) {
      ctx.strokeStyle = "rgba(200,240,250,0.35)";
      ctx.lineWidth = Math.max(1, r * 0.07);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.45, r * 0.4, 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (body.flash > 0) flashDisc(ctx, sx, sy, r, body.flash);
}

function flashDisc(ctx: CanvasRenderingContext2D, sx: number, sy: number, r: number, flash: number) {
  ctx.save();
  ctx.globalAlpha = Math.min(0.85, flash / 0.18);
  ctx.fillStyle = "#fff6e8";
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAim(
  ctx: CanvasRenderingContext2D,
  aim: AimDraw,
  toScreen: (x: number, y: number) => { x: number; y: number },
  zoom: number,
) {
  const origin = toScreen(aim.originX, aim.originY);
  const cursor = toScreen(aim.currX, aim.currY);
  const radius = Math.max(2, aim.radius * zoom);
  ctx.save();
  ctx.globalAlpha = 0.45;
  const ghost = ctx.createRadialGradient(origin.x, origin.y, radius * 0.2, origin.x, origin.y, radius);
  ghost.addColorStop(0, mix(aim.color, 255, 0.4));
  ghost.addColorStop(1, aim.color);
  ctx.fillStyle = ghost;
  ctx.beginPath();
  ctx.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (!aim.guide) {
    strokeArrow(ctx, origin.x, origin.y, cursor.x, cursor.y, BONE);
    return;
  }

  const center = toScreen(aim.guide.cx, aim.guide.cy);
  ctx.save();
  ctx.strokeStyle = LABEL_COLOR[aim.guide.label];
  ctx.globalAlpha = 0.45;
  ctx.setLineDash([5, 7]);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(center.x, center.y, aim.guide.r * zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const color = LABEL_COLOR[aim.guide.label];
  strokeArrow(ctx, origin.x, origin.y, cursor.x, cursor.y, color);
  ctx.font = "600 13px Outfit, ui-sans-serif, sans-serif";
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  const labelX = cursor.x + 10;
  const labelY = cursor.y - 8;
  ctx.fillText(aim.guide.label, labelX, labelY);
}

function strokeArrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ux = dx / len;
  const uy = dy / len;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const head = 11;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - ux * head - uy * 5.5, y1 - uy * head + ux * 5.5);
  ctx.lineTo(x1 - ux * head + uy * 5.5, y1 - uy * head - ux * 5.5);
  ctx.closePath();
  ctx.fill();
}
