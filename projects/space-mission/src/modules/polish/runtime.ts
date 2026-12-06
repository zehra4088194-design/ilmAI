// Polish runtime: attaches to the main sandbox canvas WITHOUT editing any shared file.
//
// How it hooks in (see MODULE_polish.md):
//  * Finds the sandbox <canvas role="application"> and inserts two sibling layers in its parent:
//      backdrop canvas (behind): nebula + parallax/twinkling star layers
//      overlay canvas  (above):  star bloom + orbit-trail styles
//    plus CSS vignette / film-grain divs. The sandbox canvas gets `mix-blend-mode: screen` so the near-black it
//    paints lets the backdrop through; it is removed again when the backdrop is off.
//  * Reads the camera from window.__apsis.toScreen(), bodies/events from window.__apsis.engine.
//  * Theme / font scale / high contrast / reduced motion are CSS-variable overrides in one <style> tag.
//  * Reduced motion also reaches the sim by wrapping matchMedia("(prefers-reduced-motion)").
import { createElement } from "react";
import { renderPosition, type Body } from "@/lib/sim/engine";
import { play, installAutoUnlock, getAudioEngine, setScale } from "./audio.ts";
import { createHaptics } from "./haptics.ts";
import { padActions } from "./gamepad.ts";
import { nebulaFor, themeCss, themeVars } from "./palettes.ts";
import { nebulaPixels } from "./nebula.ts";
import { QualityScaler, BUDGETS } from "./quality.ts";
import { getSettings, subscribeSettings, updateSettings, type PolishSettings } from "./settings.ts";
import { ScaleHold, sandboxScale } from "./situation.ts";
import { STRIDE, makeLayers, starScreen, starTint, twinkle, type StarLayer } from "./starfield.ts";
import { drawTrailStyle } from "./trails.ts";
import { shortcutsStore, signalTutorial, startTutorial, statsStore, tutorialStore } from "./ui-store.ts";

type Engine = NonNullable<Window["__apsis"]>["engine"];
type SimEvent = Engine["events"][number];

let started = false;

// ---------------------------------------------------------------- reduced motion (matchMedia wrapper)
type MqlHook = { query: string; proxy: MediaQueryList; fns: Set<(e: MediaQueryListEvent) => void> };
const mqlHooks = new Set<MqlHook>();
let systemReduced = false;

export const isReducedMotion = () => getSettings().reducedMotion || systemReduced;

function installMatchMediaWrapper() {
  if (typeof window === "undefined" || (window.matchMedia as unknown as { __polish?: boolean }).__polish) return;
  const orig = window.matchMedia.bind(window);
  const probe = orig("(prefers-reduced-motion: reduce)");
  systemReduced = probe.matches;
  probe.addEventListener("change", (e) => {
    systemReduced = e.matches;
    applyAll();
  });
  const wrapped = (query: string): MediaQueryList => {
    const real = orig(query);
    if (!/prefers-reduced-motion/i.test(query)) return real;
    const wantsReduce = /reduce/i.test(query) && !/no-preference/i.test(query);
    const fns = new Set<(e: MediaQueryListEvent) => void>();
    const proxy: MediaQueryList = new Proxy(real, {
      get(target, prop) {
        if (prop === "matches") return getSettings().reducedMotion ? wantsReduce : target.matches;
        if (prop === "addEventListener")
          return (type: string, fn: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) => {
            if (type === "change" && typeof fn === "function") fns.add(fn as (e: MediaQueryListEvent) => void);
            else target.addEventListener(type, fn, opts);
          };
        if (prop === "removeEventListener")
          return (type: string, fn: EventListenerOrEventListenerObject, opts?: boolean | EventListenerOptions) => {
            if (type === "change" && typeof fn === "function") fns.delete(fn as (e: MediaQueryListEvent) => void);
            else target.removeEventListener(type, fn, opts);
          };
        const v = Reflect.get(target, prop, target);
        return typeof v === "function" ? v.bind(target) : v;
      },
    });
    mqlHooks.add({ query, proxy, fns });
    return proxy;
  };
  (wrapped as unknown as { __polish: boolean }).__polish = true;
  window.matchMedia = wrapped;
}

function notifyMotionChange() {
  for (const h of mqlHooks) for (const fn of [...h.fns]) fn({ matches: h.proxy.matches, media: h.query } as MediaQueryListEvent);
}

// ---------------------------------------------------------------- theme / accessibility CSS
let styleEl: HTMLStyleElement | null = null;
let lastMotion: boolean | null = null;

function applyTheme(s: PolishSettings) {
  if (typeof document === "undefined") return;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "apsis-polish-theme";
    document.head.appendChild(styleEl);
  }
  const vars = themeVars(s.theme, s.highContrast, s.colorMode === "cvd");
  const extra = [
    `html{font-size:${(s.fontScale * 100).toFixed(1)}%}`,
    `html[data-polish-theme="light"]{color-scheme:light}`,
    `html[data-polish-motion="reduced"] *,html[data-polish-motion="reduced"] *::before,html[data-polish-motion="reduced"] *::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important;scroll-behavior:auto!important}`,
    s.highContrast
      ? `button:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:3px solid var(--color-primary)!important;outline-offset:3px!important}button,aside,header>div,footer>div{border-color:var(--color-border)!important}`
      : "",
    `@keyframes polish-grain{0%{transform:translate(0,0)}25%{transform:translate(-7%,5%)}50%{transform:translate(6%,-8%)}75%{transform:translate(-4%,-6%)}100%{transform:translate(0,0)}}`,
  ].join("");
  styleEl.textContent = themeCss(vars, extra);
  const root = document.documentElement;
  root.dataset.polishTheme = s.theme;
  root.dataset.polishContrast = s.highContrast ? "high" : "normal";
  root.dataset.polishMotion = isReducedMotion() ? "reduced" : "full";
  const reduced = isReducedMotion();
  if (lastMotion !== reduced) {
    lastMotion = reduced;
    notifyMotionChange();
  }
}

// ---------------------------------------------------------------- layers
type Layers = {
  canvas: HTMLCanvasElement;
  shell: HTMLElement;
  back: HTMLDivElement;
  nebula: HTMLCanvasElement;
  stars: HTMLCanvasElement;
  over: HTMLCanvasElement;
  vignette: HTMLDivElement;
  grain: HTMLDivElement;
};
let layers: Layers | null = null;
let layerResize: ResizeObserver | null = null;
let removeCanvasListeners: (() => void) | null = null;
let backCtx: CanvasRenderingContext2D | null = null;
let overCtx: CanvasRenderingContext2D | null = null;
const size = { w: 0, h: 0, dprBack: 1, dprOver: 1 };

function makeLayer(tag: "canvas" | "div", z: string): HTMLElement {
  const el = document.createElement(tag);
  el.setAttribute("aria-hidden", "true");
  el.dataset.polishLayer = z;
  el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
  return el;
}

function grainDataUrl(): string {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d");
  if (!g) return "";
  const img = g.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.random() * 135;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

function attach(canvas: HTMLCanvasElement): Layers | null {
  const shell = canvas.parentElement;
  if (!shell) return null;
  const back = makeLayer("div", "backdrop") as HTMLDivElement;
  back.style.background = "#000"; // pure black base so the sandbox canvas keeps its exact black level under screen blending
  const nebula = document.createElement("canvas");
  nebula.style.cssText = "position:absolute;left:-8%;top:-8%;width:116%;height:116%;will-change:transform;";
  const stars = document.createElement("canvas");
  stars.style.cssText = "position:absolute;inset:0;width:100%;height:100%;";
  back.append(nebula, stars);
  const over = makeLayer("canvas", "overlay") as HTMLCanvasElement;
  const vignette = makeLayer("div", "vignette") as HTMLDivElement;
  vignette.style.background = "radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.5) 100%)";
  vignette.style.display = "none";
  const grain = makeLayer("div", "grain") as HTMLDivElement;
  grain.style.cssText += "overflow:hidden;display:none;";
  const inner = document.createElement("div");
  inner.style.cssText = `position:absolute;inset:-20%;background-image:url(${grainDataUrl()});background-size:96px 96px;opacity:.07;mix-blend-mode:overlay;animation:polish-grain 0.9s steps(4) infinite;`;
  grain.appendChild(inner);
  // order: backdrop, [sandbox canvas], overlay, vignette, grain  (header/footer are z-10 and stay on top)
  shell.insertBefore(back, canvas);
  canvas.after(over);
  over.after(vignette);
  vignette.after(grain);
  return { canvas, shell, back, nebula, stars, over, vignette, grain };
}

function detach() {
  layerResize?.disconnect();
  layerResize = null;
  removeCanvasListeners?.();
  removeCanvasListeners = null;
  if (!layers) return;
  for (const el of [layers.back, layers.over, layers.vignette, layers.grain]) el.remove();
  layers.canvas.style.mixBlendMode = "";
  layers = null;
  backCtx = overCtx = null;
  nebulaKey = "";
}

// ---------------------------------------------------------------- render state
const scaler = new QualityScaler(getSettings().quality);
let starLayers: StarLayer[] = makeLayers("high");
let starLayersTier: "low" | "med" | "high" = "high";
let nebulaKey = "";
let backDirty = true;
let overDirty = true;
let frameNo = 0;
const glowCache = new Map<string, HTMLCanvasElement>();
const camView = { ox: 0, oy: 0, zoom: 1 };
let lastCam = { ox: NaN, oy: NaN, zoom: NaN };
const haptics = createHaptics(() => (typeof navigator !== "undefined" ? (navigator as unknown as { vibrate?: (p: number | number[]) => boolean }) : undefined));

function effective(s: PolishSettings) {
  const b = BUDGETS[scaler.tier];
  const hc = s.highContrast;
  const reduced = isReducedMotion();
  return {
    budget: b,
    nebula: s.nebula && !hc && b.backdrop,
    stars: (s.parallax || s.twinkle) && b.backdrop,
    parallax: s.parallax,
    twinkle: s.twinkle && b.twinkle && !reduced,
    bloom: s.bloom && !hc ? b.bloom : ("off" as const),
    grain: s.grain && b.grain && !hc && !reduced,
    vignette: s.vignette && !hc,
    reduced,
  };
}

function resizeLayers() {
  if (!layers) return;
  const { shell, stars, over } = layers;
  const w = shell.clientWidth;
  const h = shell.clientHeight;
  if (w === 0 || h === 0) return;
  const res = BUDGETS[scaler.tier].resScale;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  size.w = w;
  size.h = h;
  size.dprBack = Math.max(0.5, Math.min(dpr, 1.5) * res * 0.75);
  size.dprOver = Math.max(0.5, dpr * res);
  const bw = Math.max(1, Math.floor(w * size.dprBack));
  const bh = Math.max(1, Math.floor(h * size.dprBack));
  if (stars.width !== bw || stars.height !== bh) {
    stars.width = bw;
    stars.height = bh;
  }
  const ow = Math.max(1, Math.floor(w * size.dprOver));
  const oh = Math.max(1, Math.floor(h * size.dprOver));
  if (over.width !== ow || over.height !== oh) {
    over.width = ow;
    over.height = oh;
  }
  backCtx = stars.getContext("2d");
  overCtx = over.getContext("2d");
  backDirty = overDirty = true;
}

function ensureNebula(s: PolishSettings) {
  const key = `${s.palette}|${s.colorMode}|${Math.round((size.h / Math.max(1, size.w)) * 20)}`;
  if (key === nebulaKey) return;
  nebulaKey = key;
  const w = 176;
  const h = Math.max(96, Math.min(360, Math.round(w * (size.h / Math.max(1, size.w)))));
  const c = layers?.nebula ?? document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return;
  const img = g.createImageData(w, h);
  img.data.set(nebulaPixels(w, h, nebulaFor(s.palette, s.colorMode === "cvd"), 11));
  g.putImageData(img, 0, 0);
}

function drawBackdrop(e: ReturnType<typeof effective>, t: number) {
  const g = backCtx;
  if (!g || !layers) return;
  const k = size.dprBack;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, size.w, size.h);
  if (!e.stars) return;
  // the origin offset is how far the world has moved from its rest position on screen
  const rx = camView.ox - size.w / 2;
  const ry = camView.oy - size.h / 2;
  const nLayers = Math.min(starLayers.length, e.budget.starLayers);
  for (let li = 0; li < nLayers; li++) {
    const layer = starLayers[li]!;
    const d = e.parallax ? layer.depth : 0;
    for (let bucket = 0; bucket < 3; bucket++) {
      g.fillStyle = starTint(bucket / 2);
      for (let i = bucket; i < layer.count; i += 3) {
        const o = i * STRIDE;
        const p = starScreen(layer.data[o]!, layer.data[o + 1]!, d, rx, ry, size.w, size.h);
        const r = layer.data[o + 2]!;
        let a = layer.data[o + 3]!;
        if (e.twinkle) a *= twinkle(layer.data[o + 4]!, layer.data[o + 5]!, t, 0.55);
        g.globalAlpha = a;
        g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      }
    }
  }
  g.globalAlpha = 1;
}

/** Nebula is a static texture moved with a CSS transform (GPU-composited): no per-frame canvas work. */
function moveNebula(e: ReturnType<typeof effective>) {
  if (!layers) return;
  const rx = camView.ox - size.w / 2;
  const ry = camView.oy - size.h / 2;
  const mx = size.w * 0.08;
  const my = size.h * 0.08;
  const px = e.parallax ? Math.max(-mx, Math.min(mx, rx * 0.02)) : 0;
  const py = e.parallax ? Math.max(-my, Math.min(my, ry * 0.02)) : 0;
  layers.nebula.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;
}

function glowSprite(color: string): HTMLCanvasElement {
  let c = glowCache.get(color);
  if (c) return c;
  if (glowCache.size > 40) glowCache.clear();
  c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.12, color);
  grad.addColorStop(0.4, color + "55");
  grad.addColorStop(1, color + "00");
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  glowCache.set(color, c);
  return c;
}

const GLOWS = new Set(["protostar", "ms", "giant", "supergiant", "wd", "neutron"]);

function drawOverlay(s: PolishSettings, e: ReturnType<typeof effective>, engine: Engine, t: number) {
  const g = overCtx;
  if (!g) return;
  const k = size.dprOver;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, size.w, size.h);
  const styled = s.trailStyle !== "classic";
  if (styled) {
    // keep style trails visually in step with the sim's own trail: same on/off is not readable from here, so
    // we draw whenever a style is chosen (the sim's T key only toggles the base trail).
    drawTrailStyle(g, engine.bodies, camView, {
      style: s.trailStyle,
      cvd: s.colorMode === "cvd",
      cap: e.budget.trailCap,
      pointBudget: e.budget.trailPointBudget,
      reduced: e.reduced,
    });
  }
  if (e.bloom !== "off") {
    const fade = 1 - Math.min(1, engine.trauma * 1.6); // hide while the sim shakes (we do not share its shake offset)
    if (fade > 0.02) {
      g.globalCompositeOperation = "lighter";
      for (const b of engine.bodies as Body[]) {
        if (!GLOWS.has(b.form)) continue;
        const pos = renderPosition(b, engine.alpha);
        const x = camView.ox + pos.x * camView.zoom;
        const y = camView.oy + pos.y * camView.zoom;
        if (x < -80 || y < -80 || x > size.w + 80 || y > size.h + 80) continue;
        const pulse = e.reduced ? 1 : 1 + 0.05 * Math.sin(t * 1.7 + b.id);
        const base = Math.max(b.radius * camView.zoom, 3);
        const sprite = glowSprite(b.color.length === 7 ? b.color : "#e3a445");
        const kind = b.form === "giant" || b.form === "supergiant" ? 3.4 : b.form === "wd" || b.form === "neutron" ? 5 : 3;
        g.globalAlpha = (b.form === "protostar" ? 0.35 : 0.55) * fade;
        const r1 = base * kind * pulse;
        g.drawImage(sprite, x - r1, y - r1, r1 * 2, r1 * 2);
        if (e.bloom === "full") {
          g.globalAlpha = 0.3 * fade;
          const r2 = base * kind * 2.3 * pulse;
          g.drawImage(sprite, x - r2, y - r2, r2 * 2, r2 * 2);
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
  }
}

// ---------------------------------------------------------------- engine sniffing: audio, haptics, tutorial
let lastEvents: SimEvent[] | null = null;
let lastCount = -1;
let missionDoneSeen = false;
const hold = new ScaleHold("sandbox");
let nextPoll = 0;
let pointerDown: { x: number; y: number; t: number; cam: { ox: number; oy: number; zoom: number }; count: number } | null = null;
const pointers = new Set<number>();
let globalInputInstalled = false;
let recentUp = 0;
let recentUpDist = 0;

function onSimEvent(ev: SimEvent, s: PolishSettings) {
  const reduced = isReducedMotion();
  switch (ev.type) {
    case "supernova":
      play("supernova", Math.min(1, ev.mass / 400000));
      haptics.fire("supernova", s.haptics, reduced);
      if (ev.remnant === "hole") setTimeout(() => play("blackHole", 0.8), 1600);
      break;
    case "nova":
      play("discovery", 0.7);
      break;
    case "stage":
      play("discovery", 0.6);
      break;
    case "merge":
      if (ev.reduced > 50) haptics.fire("merge", s.haptics, reduced);
      break;
  }
}

function pollSim(now: number, s: PolishSettings) {
  const api = window.__apsis;
  if (!api) return;
  const engine = api.engine;
  // events produced by this frame's engine.frame(); processed once per array identity
  if (engine.events !== lastEvents) {
    lastEvents = engine.events;
    for (const ev of engine.events) onSimEvent(ev, s);
  }
  const count = engine.bodies.length;
  if (lastCount >= 0 && count > lastCount && count - lastCount <= 3) {
    haptics.fire("launch", s.haptics, isReducedMotion());
    if (now - recentUp < 600) {
      signalTutorial("placed");
      if (recentUpDist > 24) signalTutorial("flung");
    }
  }
  lastCount = count;

  if (now < nextPoll) return;
  nextPoll = now + 250;
  statsStore.set({ ...statsStore.get(), bodies: count });
  // This poll runs only while the dock gives the sandbox ownership. Other
  // scenes keep their own soundtrack, independently of their CSS/classes.
  const change = hold.update(sandboxScale(engine.bodies), now);
  if (change) setScale(change);
  const header = document.querySelector("header");
  const done = !!header && /Mission complete!/.test(header.textContent ?? "");
  if (done && !missionDoneSeen) {
    play("missionComplete");
    haptics.fire("missionComplete", s.haptics, isReducedMotion());
  }
  missionDoneSeen = done;
  if (tutorialStore.get() && document.querySelector('aside[aria-label="Body details"]')) signalTutorial("inspected");
}

function camDelta(a: { ox: number; oy: number; zoom: number }, b: { ox: number; oy: number; zoom: number }) {
  return Math.hypot(a.ox - b.ox, a.oy - b.oy) + Math.abs(a.zoom - b.zoom) * 200;
}

function installCanvasListeners(canvas: HTMLCanvasElement) {
  const onDown = (e: PointerEvent) => {
    pointers.add(e.pointerId);
    if (pointers.size >= 2) signalTutorial("navigated");
    pointerDown = { x: e.clientX, y: e.clientY, t: performance.now(), cam: { ...camView }, count: lastCount };
  };
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (!pointerDown) return;
    const dist = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
    recentUp = performance.now();
    recentUpDist = dist;
    if (camDelta(pointerDown.cam, camView) > 30) signalTutorial("navigated");
    pointerDown = null;
  };
  const onWheel = () => signalTutorial("navigated");
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("wheel", onWheel, { passive: true });
  removeCanvasListeners = () => {
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("wheel", onWheel);
  };
  if (globalInputInstalled) return;
  globalInputInstalled = true;
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  document.addEventListener("input", (e) => {
    if ((e.target as HTMLInputElement)?.type === "range") signalTutorial("explored");
  });
  document.addEventListener("click", (e) => {
    if ((e.target as HTMLElement | null)?.closest?.("header button")) signalTutorial("explored");
  });
}

function typing(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
}

let keysInstalled = false;
function installKeys() {
  if (keysInstalled) return;
  keysInstalled = true;
  window.addEventListener("keydown", (e) => {
    if (!started || e.defaultPrevented || e.repeat || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "?") {
      e.preventDefault();
      shortcutsStore.set(!shortcutsStore.get());
    } else if (e.key === "Escape" && shortcutsStore.get()) {
      shortcutsStore.set(false);
    } else if (e.key === "f" || e.key === "F") {
      updateSettings({ showFps: !getSettings().showFps });
    } else if (e.key === "m" || e.key === "M") {
      getAudioEngine().toggleMute();
    } else if (e.key === "," || e.key === ".") {
      signalTutorial("explored");
    }
  });
}

// ---------------------------------------------------------------- gamepad (optional)
let padPrev: boolean[] = [];
let padCursor = 0;
let padNext = 0;
function pollGamepad(now: number) {
  if (now < padNext || typeof navigator === "undefined" || !navigator.getGamepads) return;
  padNext = now + 50;
  const pad = Array.from(navigator.getGamepads()).find((g): g is Gamepad => !!g && g.connected);
  if (!pad) return;
  const pressed = pad.buttons.map((b) => b.pressed);
  const r = padActions(pressed, padPrev, padCursor);
  padCursor = r.presetCursor;
  padPrev = pressed;
  for (const a of r.actions) window.dispatchEvent(new KeyboardEvent("keydown", { key: a.key, code: a.code, bubbles: true }));
}

// ---------------------------------------------------------------- main loop
let raf = 0;
let last = 0;
let statClock = 0;
let fpsAcc = 0;
let fpsFrames = 0;
let tutorialTimer: ReturnType<typeof setTimeout> | null = null;
let tutorialOffered = false;

const sandboxVisible = () => window.__apsisSandboxActive === true && !document.hidden && document.documentElement.dataset.apsisClassroom !== "true";

/** Background artwork, trails, and gamepad input belong to the sandbox only. */
function syncSandboxActivity() {
  const active = sandboxVisible() && !!layers;
  const grain = layers?.grain.firstElementChild as HTMLElement | null;
  if (grain) grain.style.animationPlayState = active ? "running" : "paused";
  if (!active) {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    statClock = fpsAcc = fpsFrames = 0;
    pointerDown = null;
    pointers.clear();
    padPrev = [];
    if (tutorialTimer) clearTimeout(tutorialTimer);
    tutorialTimer = null;
    return;
  }
  if (!raf) {
    last = 0;
    backDirty = overDirty = true;
    raf = requestAnimationFrame(loop);
  }
  if (!tutorialOffered && !getSettings().tutorialDone && !tutorialStore.get() && !tutorialTimer) {
    tutorialTimer = setTimeout(() => {
      tutorialTimer = null;
      if (!sandboxVisible() || tutorialStore.get()) return;
      tutorialOffered = true;
      startTutorial();
    }, 1800);
  }
}

function applyAll() {
  const s = getSettings();
  applyTheme(s);
  scaler.setSetting(s.quality);
  const stats = statsStore.get();
  if (stats.tier !== scaler.tier || stats.setting !== s.quality) statsStore.set({ ...stats, tier: scaler.tier, setting: s.quality });
  getAudioEngine().setLite(BUDGETS[scaler.tier].audioLite);
  if (layers) {
    const e = effective(s);
    layers.back.style.display = e.nebula || e.stars ? "block" : "none";
    layers.nebula.style.display = e.nebula ? "block" : "none";
    layers.stars.style.display = e.stars ? "block" : "none";
    layers.canvas.style.mixBlendMode = e.nebula || e.stars ? "screen" : "";
    layers.vignette.style.display = e.vignette ? "block" : "none";
    layers.grain.style.display = e.grain ? "block" : "none";
    if (e.nebula) ensureNebula(s);
    if (starLayersTier !== scaler.tier) {
      starLayersTier = scaler.tier;
      starLayers = makeLayers(scaler.tier);
    }
    resizeLayers();
  }
  backDirty = overDirty = true;
}

function loop(now: number) {
  raf = 0;
  if (!layers || !sandboxVisible()) return;
  if (!layers.canvas.isConnected) {
    // the sandbox remounted (HMR / route change): re-attach to the new canvas
    detach();
    return;
  }
  raf = requestAnimationFrame(loop);
  const dtMs = last ? now - last : 16.7;
  last = now;
  frameNo++;
  const s = getSettings();

  // quality scaler + fps stats
  const changed = scaler.frame(dtMs);
  if (dtMs > 0 && dtMs <= 1000) {
    fpsAcc += dtMs;
    fpsFrames++;
  }
  if (changed) {
    statsStore.set({ ...statsStore.get(), drops: statsStore.get().drops + 1 });
    applyAll();
  }
  statClock += dtMs;
  if (statClock >= 500) {
    const fps = fpsFrames > 0 ? (fpsFrames * 1000) / fpsAcc : 0;
    statsStore.set({ ...statsStore.get(), fps: Math.round(fps), ms: fpsFrames ? fpsAcc / fpsFrames : 0, tier: scaler.tier, setting: s.quality });
    statClock = fpsAcc = fpsFrames = 0;
  }

  const api = window.__apsis;
  if (!api) return;
  const engine = api.engine;
  const e = effective(s);

  // clamp sim trail length on lower tiers (the sim keeps a ring buffer; shortening trailLen shortens the drawn trail)
  const cap = e.budget.trailCap;
  if (cap !== null) for (const b of engine.bodies) if (b.trailLen > cap) b.trailLen = cap;

  // camera from the sim's own toScreen
  const p0 = api.toScreen(0, 0);
  const p1 = api.toScreen(1, 0);
  camView.ox = p0.x;
  camView.oy = p0.y;
  camView.zoom = p1.x - p0.x;
  const camMoved = camView.ox !== lastCam.ox || camView.oy !== lastCam.oy || camView.zoom !== lastCam.zoom;
  lastCam = { ox: camView.ox, oy: camView.oy, zoom: camView.zoom };

  const t = now / 1000;
  if (e.nebula || e.stars) {
    const animated = e.twinkle && frameNo % e.budget.backdropEvery === 0;
    if (e.nebula && (backDirty || camMoved)) moveNebula(e);
    if (e.stars && (backDirty || animated || (camMoved && e.parallax))) {
      drawBackdrop(e, t);
      backDirty = false;
    } else if (!e.stars) backDirty = false;
  }
  const needOver = s.trailStyle !== "classic" || e.bloom !== "off";
  if (needOver || overDirty) {
    drawOverlay(s, e, engine, t);
    overDirty = false;
  }

  pollSim(now, s);
  if (s.gamepad) pollGamepad(now);
}

// ---------------------------------------------------------------- bootstrap
let findTimer = 0;
let remountTimer = 0;
let offSettings: (() => void) | null = null;
export function startPolish() {
  if (started || typeof window === "undefined") return;
  started = true;
  installMatchMediaWrapper();
  applyAll();
  offSettings = subscribeSettings(applyAll);
  installAutoUnlock();
  installKeys();
  // Keep app-wide keys/audio installed; suspend only the hidden canvas work.
  window.addEventListener("apsis:sandbox-visibility", syncSandboxActivity);
  window.addEventListener("apsis:classroom-visibility", syncSandboxActivity);
  document.addEventListener("visibilitychange", syncSandboxActivity);
  getAudioEngine().setScale("sandbox");
  statsStore.set({ ...statsStore.get(), setting: getSettings().quality, tier: scaler.tier });

  let tries = 0;
  findTimer = window.setInterval(() => {
    // SSR already contains the canvas. Wait for ApsisSim's hydrated effect to
    // publish its engine before inserting siblings into React's DOM.
    const canvas = window.__apsis?.engine ? document.querySelector<HTMLCanvasElement>('canvas[role="application"]') : null;
    if (!canvas && ++tries < 100) return;
    window.clearInterval(findTimer);
    findTimer = 0;
    if (canvas) bind(canvas);
  }, 150);
  // re-attach if the sandbox remounts later
  remountTimer = window.setInterval(() => {
    if (layers && !layers.canvas.isConnected) detach();
    if (layers || !window.__apsis?.engine) return;
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[role="application"]');
    if (canvas && canvas.parentElement && !canvas.parentElement.querySelector("[data-polish-layer]")) bind(canvas);
  }, 1000);

  void mountOverlays();
}

let loopStarted = false;
function bind(canvas: HTMLCanvasElement) {
  if (!window.__apsis?.engine) return;
  layers = attach(canvas);
  if (!layers) return;
  layerResize = new ResizeObserver(() => resizeLayers());
  layerResize.observe(layers.shell);
  applyAll();
  resizeLayers();
  installCanvasListeners(canvas);
  if (!loopStarted) {
    loopStarted = true;
  }
  (window as unknown as { __apsisPolish?: unknown }).__apsisPolish = {
    get active() { return sandboxVisible() && !!layers && raf !== 0; },
    get frames() { return frameNo; },
  };
  syncSandboxActivity();
}

async function mountOverlays() {
  if (document.getElementById("apsis-polish-root")) return;
  const host = document.createElement("div");
  host.id = "apsis-polish-root";
  document.body.appendChild(host);
  const [client, { PolishOverlays }] = await Promise.all([import("react-dom/client"), import("@/components/modules/polish/overlays")]);
  const createRoot = client.createRoot ?? (client as unknown as { default: typeof client }).default.createRoot; // CJS interop
  createRoot(host).render(createElement(PolishOverlays));
}

/** For tests / other modules: stop the loop and remove every layer. */
export function stopPolish() {
  if (typeof window === "undefined") return;
  window.clearInterval(findTimer);
  window.clearInterval(remountTimer);
  findTimer = remountTimer = 0;
  offSettings?.();
  offSettings = null;
  cancelAnimationFrame(raf);
  raf = 0;
  if (tutorialTimer) clearTimeout(tutorialTimer);
  tutorialTimer = null;
  window.removeEventListener("apsis:sandbox-visibility", syncSandboxActivity);
  window.removeEventListener("apsis:classroom-visibility", syncSandboxActivity);
  document.removeEventListener("visibilitychange", syncSandboxActivity);
  delete (window as unknown as { __apsisPolish?: unknown }).__apsisPolish;
  detach();
  loopStarted = false;
  started = false;
}
