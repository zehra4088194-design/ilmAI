/** Minimal orbit camera + perspective projection (no allocations in project()). y is up. */
export class Camera3D {
  yaw = 0.55; pitch = 0.52; dist = 64;
  tx = 0; ty = -3; tz = 0;
  w = 390; h = 700; focal = 480;
  // basis (updated by update())
  fx = 0; fy = 0; fz = 1; rx = 1; ry = 0; rz = 0; ux = 0; uy = 1; uz = 0; cx0 = 0; cy0 = 0; cz0 = 0;
  // outputs of project()
  sx = 0; sy = 0; sz = 0;
  resize(w: number, h: number) { this.w = w; this.h = h; this.focal = Math.min(w, h) * 1.25; }
  orbit(dyaw: number, dpitch: number) {
    this.yaw += dyaw;
    this.pitch = Math.max(-0.2, Math.min(1.5, this.pitch + dpitch));
  }
  zoom(factor: number) { this.dist = Math.max(14, Math.min(160, this.dist * factor)); }
  update() {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.cx0 = this.tx + this.dist * cp * sy; this.cy0 = this.ty + this.dist * sp; this.cz0 = this.tz + this.dist * cp * cy;
    this.fx = -cp * sy; this.fy = -sp; this.fz = -cp * cy;
    this.rx = cy; this.ry = 0; this.rz = -sy;
    // up = right x forward
    this.ux = this.ry * this.fz - this.rz * this.fy; this.uy = this.rz * this.fx - this.rx * this.fz; this.uz = this.rx * this.fy - this.ry * this.fx;
  }
  /** returns false if behind the camera; result in sx, sy, sz (view depth) */
  project(x: number, y: number, z: number): boolean {
    const dx = x - this.cx0, dy = y - this.cy0, dz = z - this.cz0;
    const zc = dx * this.fx + dy * this.fy + dz * this.fz;
    this.sz = zc;
    if (zc < 0.5) return false;
    const k = this.focal / zc;
    this.sx = this.w / 2 + (dx * this.rx + dy * this.ry + dz * this.rz) * k;
    this.sy = this.h / 2 - (dx * this.ux + dy * this.uy + dz * this.uz) * k;
    return true;
  }
  /** pixels per world unit at view depth zc */
  scaleAt(zc: number) { return this.focal / zc; }
  /** Ray through a screen point: origin = camera position, direction written to out[0..2]. */
  ray(px: number, py: number, out: number[]) {
    const a = (px - this.w / 2) / this.focal, b = -(py - this.h / 2) / this.focal;
    out[0] = this.fx + this.rx * a + this.ux * b; out[1] = this.fy + this.ry * a + this.uy * b; out[2] = this.fz + this.rz * a + this.uz * b;
  }
  /** Intersect the ray through (px,py) with a surface y = f(x,z): march along the ray, then bisect. out = hit x,y,z. */
  pick(px: number, py: number, surface: (x: number, z: number) => number, out: number[]): boolean {
    this.ray(px, py, out);
    const dx = out[0], dy = out[1], dz = out[2];
    const g = (t: number) => this.cy0 + dy * t - surface(this.cx0 + dx * t, this.cz0 + dz * t);
    let t0 = 0.5, g0 = g(t0);
    if (g0 <= 0) return false; // camera under the surface
    for (let t1 = 1.5; t1 < 420; t1 += 1) {
      const g1 = g(t1);
      if (g1 <= 0) {
        let lo = t0, hi = t1;
        for (let i = 0; i < 24; i++) { const mid = 0.5 * (lo + hi); if (g(mid) > 0) lo = mid; else hi = mid; }
        const t = 0.5 * (lo + hi);
        const x = this.cx0 + dx * t, z = this.cz0 + dz * t;
        if (Math.abs(x) > 70 || Math.abs(z) > 70) return false;
        out[0] = x; out[1] = surface(x, z); out[2] = z;
        return true;
      }
      t0 = t1; g0 = g1;
    }
    return false;
  }
}
