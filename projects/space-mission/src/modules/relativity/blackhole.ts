/**
 * Schwarzschild null-geodesic ray tracer for a thin accretion disc (geometric units G=c=1, lengths in M = GM/c^2,
 * so r_s = 2, photon sphere 3, ISCO 6, shadow radius 3*sqrt(3) = 5.196).
 * A ray with impact parameter b obeys  u'' + u = 3 u^2  (u = 1/r, ' = d/dphi), with u(0)=0, u'(0)=1/b (traced backwards from the camera).
 * The disc crossing is found where the ray's plane meets the disc plane; Doppler/gravitational shift uses
 *   g = sqrt(1 - 3/r) / (1 + Omega * X * sin(i)),  Omega = r^(-3/2)   (Luminet 1979), brightness ~ g^4.
 * Only non-spinning holes are ray-traced (Kerr would need a different metric) — spin changes the readouts, not this image.
 */
export const B_CRIT = 3 * Math.sqrt(3);

export type RayResult = { kind: 0 | 1 | 2; r: number; phi: number; phiEnd: number }; // 0 escaped, 1 captured, 2 disc hit
const out: RayResult = { kind: 0, r: 0, phi: 0, phiEnd: 0 };

/** Trace one ray. cosI/sinI: observer inclination from the disc axis. yb = Y/b (image-plane unit component along "up"). */
export function traceRay(b: number, cosI: number, sinI: number, yb: number, rin: number, rout: number, phiMax = 4 * Math.PI, res: RayResult = out): RayResult {
  const h = 0.025;
  let u = 0, v = 1 / b, phi = 0;
  let fPrev = cosI; // f(0) = cos i
  res.kind = 0; res.r = 0; res.phi = 0; res.phiEnd = 0;
  let hit = false;
  while (phi < phiMax) {
    // RK4 for u'' = -u + 3u^2
    const a1 = -u + 3 * u * u;
    const u2 = u + 0.5 * h * v, v2 = v + 0.5 * h * a1, a2 = -u2 + 3 * u2 * u2;
    const u3 = u + 0.5 * h * v2, v3 = v + 0.5 * h * a2, a3 = -u3 + 3 * u3 * u3;
    const u4 = u + h * v3, v4 = v + h * a3, a4 = -u4 + 3 * u4 * u4;
    const un = u + (h / 6) * (v + 2 * v2 + 2 * v3 + v4);
    const vn = v + (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    const pn = phi + h;
    if (!hit) {
      const f = Math.cos(pn) * cosI + Math.sin(pn) * yb * sinI;
      if ((fPrev < 0 && f >= 0) || (fPrev > 0 && f <= 0)) {
        const t = fPrev / (fPrev - f);
        const ui = u + (un - u) * t;
        if (ui > 0) {
          const r = 1 / ui;
          if (r >= rin && r <= rout) { res.kind = 2; res.r = r; res.phi = phi + h * t; hit = true; }
        }
      }
      fPrev = f;
    }
    if (hit) { res.phiEnd = pn; return res; }
    if (un >= 0.5) { res.kind = 1; res.phiEnd = pn; return res; }
    if (un <= 0 && pn > 0.01) {
      res.kind = 0; res.phiEnd = phi + (h * u) / (u - un); // interpolate where u crosses 0
      return res;
    }
    u = un; v = vn; phi = pn;
  }
  res.kind = 0; res.phiEnd = phi;
  return res;
}

/** Total angle swept by an escaping ray = pi + deflection. Weak field: deflection ~ 4/b. */
export function deflection(b: number): number {
  const r = traceRay(b, 0, 1, 0, 1e9, 1e9, 4 * Math.PI); // no disc
  return r.kind === 0 ? r.phiEnd - Math.PI : Infinity;
}

export type BHImage = {
  n: number; fov: number; incl: number; rin: number; rout: number;
  kind: Uint8Array; // 0 sky, 1 captured, 2 disc
  r: Float32Array; // disc radius (M) at hit
  psi: Float32Array; // disc azimuth at hit
  gx: Float32Array; // X sin(i) factor for Doppler
  sky: Uint8Array; // star brightness 0..255 for escaped rays
  row: number; // rows finished
};
export function newImage(n: number, fov: number, incl: number, rin: number, rout: number): BHImage {
  return { n, fov, incl, rin, rout, kind: new Uint8Array(n * n), r: new Float32Array(n * n), psi: new Float32Array(n * n), gx: new Float32Array(n * n), sky: new Uint8Array(n * n), row: 0 };
}
function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177; h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
/** Smooth procedural star sky as a function of a direction (lon, lat). */
export function skyStars(nx: number, ny: number, nz: number): number {
  const lon = Math.atan2(ny, nx), lat = Math.asin(Math.max(-1, Math.min(1, nz)));
  const K = 22;
  const gx = (lon / Math.PI) * K, gy = (lat / (Math.PI / 2)) * (K / 2);
  const ix = Math.floor(gx), iy = Math.floor(gy);
  let best = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = ix + dx, cy = iy + dy;
    if (hash2(cx, cy) < 0.55) continue;
    const sx = cx + hash2(cx + 91, cy + 17), sy = cy + hash2(cx + 5, cy + 63);
    const d2 = (gx - sx) ** 2 + (gy - sy) ** 2;
    const br = 0.35 + 0.65 * hash2(cx + 7, cy + 301);
    const v = br * Math.exp(-d2 / 0.012);
    if (v > best) best = v;
  }
  return Math.min(255, best * 255);
}
/** Trace rows [row, row+count) of the image; returns true when finished. */
export function traceRows(img: BHImage, count: number): boolean {
  const { n, fov, incl, rin, rout } = img;
  const cosI = Math.cos(incl), sinI = Math.sin(incl);
  const end = Math.min(n, img.row + count);
  const res: RayResult = { kind: 0, r: 0, phi: 0, phiEnd: 0 };
  for (let iy = img.row; iy < end; iy++) {
    for (let ix = 0; ix < n; ix++) {
      const X = ((ix + 0.5 - n / 2) / (n / 2)) * fov, Y = -((iy + 0.5 - n / 2) / (n / 2)) * fov;
      const b = Math.hypot(X, Y), yb = Y / b, xb = X / b, k = iy * n + ix;
      traceRay(b, cosI, sinI, yb, rin, rout, 4 * Math.PI, res);
      img.kind[k] = res.kind;
      if (res.kind === 2) {
        // position direction in the disc frame: n = cos(phi) o + sin(phi) e,  o = (sin i,0,cos i), e = xb*ex + yb*ey
        // ex=(0,1,0), ey=(-cos i,0,sin i)
        const cp = Math.cos(res.phi), sp = Math.sin(res.phi);
        const nx = cp * sinI + sp * (-cosI * yb), ny = sp * xb;
        img.r[k] = res.r; img.psi[k] = Math.atan2(ny, nx); img.gx[k] = X * sinI;
      } else if (res.kind === 0) {
        const cp = Math.cos(res.phiEnd), sp = Math.sin(res.phiEnd);
        const nx = cp * sinI + sp * (-cosI * yb), ny = sp * xb, nz = cp * cosI + sp * (yb * sinI);
        img.sky[k] = skyStars(nx, ny, nz);
      }
    }
  }
  img.row = end;
  return end >= n;
}
/** Blackbody-ish colour for a temperature in arbitrary units (t ~ 0..1.6) -> rgb 0..255. */
export function heat(t: number, out: number[]) {
  const x = Math.max(0, Math.min(1.8, t));
  out[0] = Math.min(255, 255 * Math.min(1, x * 1.9));
  out[1] = Math.min(255, 255 * Math.max(0, Math.min(1, (x - 0.15) * 1.3)));
  out[2] = Math.min(255, 255 * Math.max(0, Math.min(1, (x - 0.55) * 1.5)));
}
