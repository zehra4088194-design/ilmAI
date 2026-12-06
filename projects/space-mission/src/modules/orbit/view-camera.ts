/** Orthographic Earth camera. Distances are km; offsets are CSS pixels. */
export type EarthCamera = { viewKm: number; offsetX: number; offsetY: number };

export const EARTH_NEAR_KM = 7600;
export const EARTH_FAR_KM = 560000;
export const EARTH_START_KM = 15000;

export const clampEarthView = (km: number) => Math.max(EARTH_NEAR_KM, Math.min(EARTH_FAR_KM, km));

/**
 * Zoom an orthographic projection about a pixel, preserving the point below it.
 * `delta` is logarithmic: positive moves away. False means the far limit was
 * already reached and the world can continue into the Solar System.
 */
export function zoomEarthAt(camera: EarthCamera, width: number, height: number, x: number, y: number, delta: number): boolean {
  if (![width, height, x, y, delta, camera.viewKm].every(Number.isFinite) || width <= 0 || height <= 0) return true;
  if (delta > 0 && camera.viewKm >= EARTH_FAR_KM - 0.001) return false;
  const previous = camera.viewKm;
  const next = clampEarthView(previous * Math.exp(Math.max(-4, Math.min(4, delta))));
  const ratio = previous / next;
  const cx = width / 2 + camera.offsetX;
  const cy = height * 0.44 + camera.offsetY;
  camera.offsetX = x + (cx - x) * ratio - width / 2;
  camera.offsetY = y + (cy - y) * ratio - height * 0.44;
  camera.viewKm = next;
  return true;
}

/** Canvas coordinates for a projected point in the camera's plane. */
export function earthToScreen(camera: EarthCamera, width: number, height: number, xKm: number, yKm: number) {
  const scale = Math.min(width, height) / (2 * camera.viewKm);
  return { x: width / 2 + camera.offsetX + xKm * scale, y: height * 0.44 + camera.offsetY + yKm * scale };
}
