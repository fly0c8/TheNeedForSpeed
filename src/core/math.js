// Small dependency-free math helpers shared by the simulation and the renderer.
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const DEG = Math.PI / 180;

/** Seeded random generator (mulberry32): the world is identical on every load. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 2D value noise in [-1, 1] with quintic interpolation (smooth curvature). */
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

export function fbm(x, y, octaves = 4, gain = 0.5) {
  let s = 0, a = 1, n = 0;
  for (let i = 0; i < octaves; i++) {
    s += a * noise2(x, y); n += a; a *= gain;
    const t = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62; x = t;
  }
  return s / n;
}

/** Ridged noise in [0, 1]: sharp crests, used for the mountains. */
export function ridged(x, y, octaves = 5) {
  let s = 0, a = 1, n = 0, w = 1;
  for (let i = 0; i < octaves; i++) {
    let r = 1 - Math.abs(noise2(x, y)); r *= r;
    s += a * r * w; n += a; w = clamp(r * 1.6); a *= 0.5;
    const t = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62; x = t;
  }
  return s / n;
}

/** Monotone piecewise interpolation of [[x, y], ...] keys with smooth joins. */
export function keyed(keys) {
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (x <= keys[i][0]) {
        const [x0, y0] = keys[i - 1], [x1, y1] = keys[i];
        return lerp(y0, y1, smoothstep(x0, x1, x));
      }
    }
    return keys[keys.length - 1][1];
  };
}

export function formatTime(t, digits = 2) {
  if (!isFinite(t)) return '--:--.--';
  const k = 10 ** digits, n = Math.round(t * k);
  const m = Math.floor(n / (60 * k)), s = Math.floor(n / k) - m * 60;
  return `${m}:${String(s).padStart(2, '0')}.${String(n % k).padStart(digits, '0')}`;
}
export function formatDelta(d) {
  return (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2);
}
