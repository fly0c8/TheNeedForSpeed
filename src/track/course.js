// Turns a course description into geometry: centre line, height field, nets, gates.
// No three.js in here, so the same code runs in the browser and in the Node tests.
import { clamp, lerp, smoothstep, keyed, fbm, noise2, ridged, DEG } from '../core/math.js';

const STEP = 2;          // metres between centre-line samples
const CELL = 8;          // metres per cell of the wide terrain grid
const MARGIN = 620;      // terrain around the course
export const RIBBON = 58; // half width of the finely modelled strip

export class Course {
  constructor(def) {
    this.def = def;
    this.length = def.length;
    this.s0 = -40;
    this.s1 = def.length + def.runout;
    this.step = STEP;
    this.#centreLine();
    this.#hash();
    this.#baseGrid();
    this.#gates();
  }

  #centreLine() {
    const { def } = this;
    const n = this.n = Math.round((this.s1 - this.s0) / STEP) + 1;
    const grad = keyed(def.gradient), cross = keyed(def.crossSlope);
    const wl = keyed(def.width.map(([s, l]) => [s, l])), wr = keyed(def.width.map(([s, , r]) => [s, r]));
    const f = () => new Float64Array(n);
    const p = { x: f(), y: f(), z: f(), h: f(), k: f(), c: f(), g: f(), wl: f(), wr: f(), bump: f(), ice: f(), exl: f(), exr: f(), hx: f() };

    // Slope profile. Steep key passages keep their published gradient; the rest is scaled
    // slightly so that the total drop is exactly the real one.
    const slopeAt = (i, scale) => {
      const s = this.s0 + i * STEP, g = grad(s);
      return g / 100 * (g > 3 && g < 35 && s > 260 ? scale : 1);
    };
    const drop = (scale) => {
      let d = 0;
      for (let i = 0; i < n; i++) { const s = this.s0 + i * STEP; if (s >= 0 && s < def.length) d += Math.sin(Math.atan(slopeAt(i, scale))) * STEP; }
      return d;
    };
    let lo = 0.5, hi = 1.8;
    const want = def.startAltitude - def.finishAltitude;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (drop(m) < want) lo = m; else hi = m; }
    this.gradientScale = (lo + hi) / 2;

    // Curvature: constant inside each turn, then smoothed at entry and exit.
    const raw = f();
    for (const [a, b, deg] of def.turns)
      for (let i = 0; i < n; i++) { const s = this.s0 + i * STEP; if (s >= a && s < b) raw[i] += deg * DEG / (b - a); }
    const blur = (src, r) => {
      const out = f();
      for (let i = 0; i < n; i++) { let v = 0, w = 0; for (let j = -r; j <= r; j++) { const q = 1 - Math.abs(j) / (r + 1); v += q * src[clamp(i + j, 0, n - 1)]; w += q; } out[i] = v / w; }
      return out;
    };
    p.k.set(blur(raw, 7));

    let x = 0, z = 0, y = def.startAltitude - def.finishAltitude, h = def.startHeading * DEG;
    const i0 = Math.round(-this.s0 / STEP);
    const put = (i) => { p.x[i] = x; p.y[i] = y; p.z[i] = z; p.h[i] = h; };
    const walk = (i, dir) => {
      const a = Math.atan(p.g[i]), ds = STEP * dir;
      h += p.k[i] * ds / 2;
      x += Math.sin(h) * Math.cos(a) * ds; z -= Math.cos(h) * Math.cos(a) * ds; y -= Math.sin(a) * ds;
      h += p.k[i] * ds / 2;
    };
    for (let i = 0; i < n; i++) p.g[i] = slopeAt(i, this.gradientScale);
    for (let i = i0; i < n; i++) { put(i); walk(i, 1); }
    x = 0; z = 0; y = want; h = def.startHeading * DEG;
    for (let i = i0 - 1; i >= 0; i--) { walk(i, -1); put(i); }

    for (let i = 0; i < n; i++) {
      const s = this.s0 + i * STEP;
      p.c[i] = cross(s); p.wl[i] = wl(s); p.wr[i] = wr(s);
      for (const [a, b, v] of def.bumps) p.bump[i] = Math.max(p.bump[i], v * smoothstep(a - 10, a + 15, s) * (1 - smoothstep(b - 15, b + 10, s)));
      for (const [a, b, v] of def.ice) p.ice[i] = Math.max(p.ice[i], v * smoothstep(a - 15, a + 15, s) * (1 - smoothstep(b - 15, b + 15, s)));
    }
    // On the inside of a bend the strip may not reach past the centre of curvature.
    const lim = (sign) => {
      const e = f();
      for (let i = 0; i < n; i++) { const k = p.k[i] * sign; e[i] = k > 1e-4 ? Math.min(RIBBON, 0.84 / k) : RIBBON; }
      const m = f();
      for (let i = 0; i < n; i++) { let v = RIBBON; for (let j = -12; j <= 12; j++) v = Math.min(v, e[clamp(i + j, 0, n - 1)] + Math.max(0, Math.abs(j) - 4) * 3); m[i] = v; }
      return blur(m, 4);
    };
    p.exr.set(lim(1)); p.exl.set(lim(-1));
    this.p = p;
  }

  #hash() {
    this.hc = 32; this.hmap = new Map();
    for (let i = 0; i < this.n; i++) {
      const k = Math.floor(this.p.x[i] / this.hc) * 4096 + Math.floor(this.p.z[i] / this.hc);
      if (!this.hmap.has(k)) this.hmap.set(k, []);
      this.hmap.get(k).push(i);
    }
  }

  /** Nearest centre-line sample; -1 when further than about 96 m. */
  nearest(x, z) {
    const cx = Math.floor(x / this.hc), cz = Math.floor(z / this.hc);
    let best = -1, bd = Infinity;
    for (let r = 0; r <= 3; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const l = this.hmap.get((cx + a) * 4096 + cz + b);
        if (l) for (const i of l) { const dx = x - this.p.x[i], dz = z - this.p.z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
      }
      if (best >= 0 && bd < (r * this.hc) ** 2) break;
    }
    return best;
  }

  /**
   * Course coordinates of a point: s along, d across (positive = right).
   * `hint` is the previous s; without it the whole course is searched.
   */
  project(x, z, hint, out = {}) {
    const { p, n } = this;
    let i;
    if (hint === undefined) { i = this.nearest(x, z); if (i < 0) return null; }
    else {
      i = clamp(Math.round((hint - this.s0) / STEP), 0, n - 1);
      const dist = (j) => (x - p.x[j]) ** 2 + (z - p.z[j]) ** 2;
      let d = dist(i);
      for (let g = 0; g < 80; g++) {
        const a = i > 0 ? dist(i - 1) : Infinity, b = i < n - 1 ? dist(i + 1) : Infinity;
        if (a < d && a <= b) { i--; d = a; } else if (b < d) { i++; d = b; } else break;
      }
    }
    // Refine between samples: solve for the point whose tangent is perpendicular to the offset.
    let f = i;
    for (let k = 0; k < 3; k++) {
      const j = clamp(Math.floor(f), 0, n - 2), t = f - j;
      const h = lerp(p.h[j], p.h[j + 1], t);
      const px = lerp(p.x[j], p.x[j + 1], t), pz = lerp(p.z[j], p.z[j + 1], t);
      const sh = Math.sin(h), ch = -Math.cos(h);
      const along = (x - px) * sh + (z - pz) * ch;
      const across = (x - px) * -ch + (z - pz) * sh;
      const len = Math.hypot(p.x[j + 1] - p.x[j], p.z[j + 1] - p.z[j]);
      const den = Math.max(0.12, 1 - across * p.k[j] * STEP / len);
      f = clamp(f + along / len / den, 0, n - 1.001);
      out.d = across;
    }
    out.f = f; out.s = this.s0 + f * STEP;
    return out;
  }

  /** Interpolated centre-line property at s. */
  at(name, s) {
    const f = clamp((s - this.s0) / STEP, 0, this.n - 1.001), i = f | 0;
    return lerp(this.p[name][i], this.p[name][i + 1], f - i);
  }

  /** World position of course coordinates. */
  point(s, d = 0, out = {}) {
    const h = this.at('h', s);
    out.x = this.at('x', s) + Math.cos(h) * d; out.z = this.at('z', s) + Math.sin(h) * d;
    out.h = h; out.y = this.height(out.x, out.z, s);
    return out;
  }

  #spline(a, f) {
    const i = f | 0, t = f - i, n = this.n;
    const p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[Math.min(n - 1, i + 1)], p3 = a[Math.min(n - 1, i + 2)];
    // Uniform cubic B-spline: continuous curvature, so the skis see no kinks.
    const t2 = t * t, t3 = t2 * t;
    return ((1 - 3 * t + 3 * t2 - t3) * p0 + (4 - 6 * t2 + 3 * t3) * p1 + (1 + 3 * t + 3 * t2 - 3 * t3) * p2 + t3 * p3) / 6;
  }

  #q = {};
  /** Snow height at a world position. This one function drives physics and rendering. */
  height(x, z, hint) {
    const q = this.project(x, z, hint, this.#q);
    if (!q) return this.base(x, z);
    return this.heightSD(q.f, q.d, x, z);
  }

  heightSD(f, d, x, z) {
    const p = this.p, i = f | 0, t = f - i;
    const lim = d > 0 ? lerp(p.exr[i], p.exr[i + 1], t) : lerp(p.exl[i], p.exl[i + 1], t);
    const net = d > 0 ? lerp(p.wr[i], p.wr[i + 1], t) : lerp(p.wl[i], p.wl[i + 1], t);
    const ad = Math.abs(d), start = Math.min(net + 2, lim * 0.6);
    const w = 1 - smoothstep(start, lim * 0.97, ad);
    if (w <= 0) return this.base(x, z);
    const c = lerp(p.c[i], p.c[i + 1], t), soft = 34 * Math.tanh(d / 34);
    let y = this.#spline(p.y, f) + c * soft;
    const b = lerp(p.bump[i], p.bump[i + 1], t);
    const s = this.s0 + f * STEP;
    if (b > 0) y += b * (noise2(s * 0.085, d * 0.06 + 7) + 0.45 * noise2(s * 0.21 + 40, d * 0.13));
    // Natural ground and a rolled lip outside the nets.
    const out = smoothstep(net - 1, net + 9, ad);
    if (out > 0) y += out * (0.55 + 0.9 * noise2(x * 0.06, z * 0.06) + 0.3 * noise2(x * 0.19, z * 0.19));
    // Banks and gullies that stop at the nets, for bridges and underpasses.
    if (this.def.earth && ad > net) for (const [at, half, h] of this.def.earth) {
      const e = 1 - smoothstep(half * 0.45, half, Math.abs(s - at)); if (e > 0) y += e * h * smoothstep(net + 0.4, net + 4, ad);
    }
    return w >= 1 ? y : lerp(this.base(x, z), y, w);
  }

  /** Landscape far from the course, also used for the horizon. */
  far(x, z) {
    const r = Math.hypot(x - this.mid.x, z - this.mid.z);
    const uphill = (x - this.mid.x) * this.up.x + (z - this.mid.z) * this.up.z;
    const valley = smoothstep(500, 2600, uphill);           // home mountain behind the start
    const opposite = smoothstep(1300, 5200, -uphill);       // Kitzbüheler Horn side
    const { home, opposite: opp, ridge } = this.def.world.far;
    const m = ridged(x * 0.00023 + 3.1, z * 0.00023 + 8.7, 6);
    const hills = 60 * fbm(x * 0.0021, z * 0.0021, 4);
    const y = -25 + hills * smoothstep(500, 1500, r) + valley * (home[0] + home[1] * m) + opposite * (opp[0] + opp[1] * m * m + 300 * m) + smoothstep(1600, 5200, r) * 760 * m;
    return ridge ? Math.max(y, this.#ridge(x, z, ridge)) : y;
  }

  /** A chain of real summits: [bearing in degrees, distance, height above the finish], joined by a crest. */
  #ridge(x, z, list) {
    const pts = this.ridgePts ||= list.map(([b, r, h]) => ({ x: this.mid.x + Math.sin(b * DEG) * r, z: this.mid.z - Math.cos(b * DEG) * r, h }));
    // Bend the ridge line and its flanks, so that no summit is a smooth cone.
    const ox = x, oz = z;
    x += 420 * fbm(ox * 0.0011, oz * 0.0011, 4); z += 420 * fbm(ox * 0.0011 + 31, oz * 0.0011 + 17, 4);
    let best = -Infinity;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
      const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      best = Math.max(best, lerp(a.h, b.h, t) - 1.25 * d + 0.62 * Math.max(0, d - 1150));
    }
    return best + 620 * (ridged(ox * 0.0009 + 5, oz * 0.0009, 5) - 0.55) + 160 * fbm(ox * 0.004, oz * 0.004, 3);
  }

  #baseGrid() {
    const p = this.p, n = this.n;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); z0 = Math.min(z0, p.z[i]); z1 = Math.max(z1, p.z[i]); }
    x0 -= MARGIN; z0 -= MARGIN; x1 += MARGIN; z1 += MARGIN;
    const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1;
    const e = this.n - 1;
    this.mid = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    const ux = p.x[0] - p.x[e], uz = p.z[0] - p.z[e], ul = Math.hypot(ux, uz);
    this.up = { x: ux / ul, z: uz / ul };
    const g = this.grid = { x0, z0, nx, nz, cell: CELL, h: new Float32Array(nx * nz), dist: new Float32Array(nx * nz) };
    // Distance-weighted average of the course height on a coarse grid, then detail on top.
    const C = 4, mx = Math.ceil(nx / C) + 2, mz = Math.ceil(nz / C) + 2;
    const ch = new Float32Array(mx * mz), cd = new Float32Array(mx * mz);
    const samples = [];
    for (let i = 0; i < n; i += 8) samples.push(i);
    for (let b = 0; b < mz; b++) for (let a = 0; a < mx; a++) {
      const x = x0 + a * C * CELL, z = z0 + b * C * CELL;
      let v = 0, w = 0, md = Infinity;
      for (const i of samples) {
        const d2 = (x - p.x[i]) ** 2 + (z - p.z[i]) ** 2, q = 1 / (d2 + 500) ** 2;
        v += q * p.y[i]; w += q; if (d2 < md) md = d2;
      }
      ch[b * mx + a] = v / w; cd[b * mx + a] = Math.sqrt(md);
    }
    const coarse = (arr, fx, fz) => {
      const i = Math.min(fx | 0, mx - 2), j = Math.min(fz | 0, mz - 2), u = fx - i, v = fz - j;
      return lerp(lerp(arr[j * mx + i], arr[j * mx + i + 1], u), lerp(arr[(j + 1) * mx + i], arr[(j + 1) * mx + i + 1], u), v);
    };
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const x = x0 + a * CELL, z = z0 + b * CELL;
      const d = coarse(cd, a / C, b / C);
      let y = coarse(ch, a / C, b / C);
      const alt = smoothstep(-10, 220, y);
      const away = smoothstep(40, 330, d);
      y += away * alt * (70 * fbm(x * 0.0045 + 9, z * 0.0045, 4) + 25) + smoothstep(25, 90, d) * (0.25 + alt) * 3.5 * fbm(x * 0.03, z * 0.03, 3);
      const edge = Math.min(a, b, nx - 1 - a, nz - 1 - b) * CELL;
      const f = smoothstep(260, 610, d) * smoothstep(420, 60, edge) + smoothstep(60, 0, edge);
      if (f > 0) y = lerp(y, this.far(x, z), Math.min(1, f));
      g.h[b * nx + a] = y; g.dist[b * nx + a] = d;
    }
  }

  /** Bicubic (B-spline) lookup in the wide terrain grid. */
  base(x, z) {
    const g = this.grid;
    const fx = clamp((x - g.x0) / g.cell, 1, g.nx - 2.001), fz = clamp((z - g.z0) / g.cell, 1, g.nz - 2.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
    const wx0 = (1 - u) ** 3 / 6, wx1 = (4 - 6 * u * u + 3 * u ** 3) / 6, wx3 = u ** 3 / 6, wx2 = 1 - wx0 - wx1 - wx3;
    const wz0 = (1 - v) ** 3 / 6, wz1 = (4 - 6 * v * v + 3 * v ** 3) / 6, wz3 = v ** 3 / 6, wz2 = 1 - wz0 - wz1 - wz3;
    const h = g.h, nx = g.nx;
    const row = (r) => { const o = Math.min(g.nz - 1, r) * nx + i; return h[o - 1] * wx0 + h[o] * wx1 + h[o + 1] * wx2 + h[Math.min(o + 2, nx * g.nz - 1)] * wx3; };
    return row(j - 1) * wz0 + row(j) * wz1 + row(j + 1) * wz2 + row(j + 2) * wz3;
  }

  /** Surface normal by central differences. */
  normal(x, z, hint, e = 0.6, out = {}) {
    const dx = (this.height(x + e, z, hint) - this.height(x - e, z, hint)) / (2 * e);
    const dz = (this.height(x, z + e, hint) - this.height(x, z - e, hint)) / (2 * e);
    const l = 1 / Math.hypot(dx, 1, dz);
    out.x = -dx * l; out.y = l; out.z = -dz * l;
    return out;
  }

  #gates() {
    this.gates = this.def.gates.map((g, i) => ({ ...g, index: i, left: g.shift - g.width / 2, right: g.shift + g.width / 2 }));
  }

  sectionAt(s) {
    const l = this.def.sections;
    let i = 0; while (i < l.length - 1 && s >= l[i + 1].s) i++;
    return i;
  }
}
