/** Blackbody-ish colour from effective temperature (K). Approximation (Tanner Helland fit), slightly lifted so it reads on a dark UI. */
export function teffToRgb(teffK: number): [number, number, number] {
  const t = Math.min(40000, Math.max(1000, teffK)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const c = (x: number) => Math.round(Math.min(255, Math.max(0, x)));
  return [c(r), c(g), c(b)];
}

export const rgba = (c: readonly [number, number, number], a: number): string => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export const mix = (a: readonly [number, number, number], b: readonly [number, number, number], t: number): [number, number, number] => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];
