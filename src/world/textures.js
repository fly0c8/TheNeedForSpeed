// Every texture is drawn at load time, so there are no image files to ship.
import * as THREE from 'three/webgpu';
import { rng } from '../core/math.js';

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function canvasTexture(w, h, draw, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

/** Tiling height noise on an n×n lattice, several octaves. */
function tileNoise(n, base, octaves, seed, gain = 0.55) {
  const out = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0; o < octaves; o++) {
    const p = base << o, r = rng(seed + o * 977), lat = Float32Array.from({ length: p * p }, () => r() * 2 - 1);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / n * p, fy = y / n * p, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j;
      const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), i1 = (i + 1) % p, j1 = (j + 1) % p;
      out[y * n + x] += amp * ((lat[j * p + i] * (1 - a) + lat[j * p + i1] * a) * (1 - b) + (lat[j1 * p + i] * (1 - a) + lat[j1 * p + i1] * a) * b);
    }
    tot += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

/** RG = surface slope, B = soft variation, A = sparkle grains. */
export function snowDetail() {
  const n = 512, h = tileNoise(n, 8, 6, 11, 0.62), soft = tileNoise(n, 4, 5, 77), r = rng(5);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    data[i * 4] = Math.max(0, Math.min(255, 128 + dx * 700)); data[i * 4 + 1] = Math.max(0, Math.min(255, 128 + dy * 700));
    data[i * 4 + 2] = Math.max(0, Math.min(255, 128 + soft[i] * 190));
    data[i * 4 + 3] = r() > 0.985 ? 255 * r() : 0;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** One ring of branches for the conifers. Transparent between the twigs. */
export function branchTexture(kind = 'spruce') {
  const larch = kind === 'larch';
  const c = canvas(512, 256, (g, w, h) => {
    const r = rng(larch ? 9 : 3);
    if (!larch) { const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#1c2c24'); grd.addColorStop(1, '#2a4034'); g.fillStyle = grd; g.fillRect(0, 0, w, h * 0.42); }
    const n = larch ? 46 : 64;
    for (let pass = 0; pass < (larch ? 1 : 2); pass++) for (let i = 0; i < n; i++) {
      const x0 = (i + r() * 0.8) / n * w, len = h * (larch ? 0.55 + r() * 0.42 : 0.62 + r() * 0.36), lean = (r() - 0.5) * 34;
      for (const ox of [-w, 0, w]) {
        const x = x0 + ox; if (x < -60 || x > w + 60) continue;
        g.strokeStyle = larch ? '#5b4836' : '#2b2419'; g.lineWidth = larch ? 2.4 : 2;
        g.beginPath(); g.moveTo(x, larch ? 0 : h * 0.2); g.quadraticCurveTo(x + lean * 0.3, len * 0.5, x + lean, len); g.stroke();
        const q = rng(i * 31 + pass * 7 + 1);
        for (let k = 0; k < (larch ? 15 : 30); k++) {
          const t = 0.16 + 0.84 * k / (larch ? 15 : 30), px = x + lean * t * t, py = len * t, s = (1 - t * 0.55) * (larch ? 12 : 21) * (0.7 + q() * 0.6);
          for (const sg of [-1, 1]) {
            const v = q();
            g.strokeStyle = larch ? `rgb(${104 + v * 40},${80 + v * 32},${54 + v * 22})` : `rgb(${34 + v * 28},${54 + v * 34},${44 + v * 26})`;
            g.lineWidth = larch ? 1.4 : 3.2;
            g.beginPath(); g.moveTo(px, py); g.lineTo(px + sg * s, py + s * 0.62); g.stroke();
          }
        }
        // Snow lying on the branch
        if (r() < (larch ? 0.5 : 0.8)) {
          const t0 = 0.18 + r() * 0.35, t1 = t0 + 0.22 + r() * 0.3;
          g.lineCap = 'round'; g.lineWidth = larch ? 2.4 : 4 + r() * 6; g.strokeStyle = `rgba(${r() < 0.5 ? '232,240,249' : '196,212,230'},${larch ? 1 : 0.72})`;
          g.beginPath(); g.moveTo(x + lean * t0 * t0, len * t0); g.lineTo(x + lean * t1 * t1, len * t1); g.stroke();
        }
      }
    }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export function netTexture() {
  return canvasTexture(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(214,38,30,1)'; g.lineWidth = 5;
    for (let i = 0; i <= 4; i++) { const p = i * 32; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  }, { repeat: true });
}

export const BANNERS = [
  ['', '#c8102e', '#ffffff', '900 italic'], ['', '#ffffff', '#c8102e', '900'],
  ['', '#0b2a4a', '#ffffff', '800'], ['NORDLICHT', '#0f7f8c', '#eafff8', '800'],
  ['GIPFELWERK', '#f4b400', '#1c1c1c', '900'], ['FIRNBLITZ', '#14213d', '#ffd23f', '900 italic'],
  ['EDELKANTE', '#e9edf2', '#1b3a5c', '800'], ['', '#7a0f1e', '#ffe9d6', '800'],
];
/** Eight banners stacked in one texture; the brands are invented. */
export function bannerAtlas(names) { // names fill the four empty boards
  return canvasTexture(1024, 1024, (g, w, h) => {
    const rh = h / BANNERS.length; let k = 0; g.textBaseline = 'middle'; g.textAlign = 'center';
    BANNERS.forEach(([t, bg, fg, weight], i) => {
      g.fillStyle = bg; g.fillRect(0, i * rh, w, rh);
      g.fillStyle = fg; g.fillRect(0, i * rh + rh * 0.9, w, rh * 0.04);
      g.font = `${weight} 88px "Arial Narrow", Arial, sans-serif`;
      g.fillText(t || names[k++], w / 2, i * rh + rh * 0.49, w * 0.86);
    });
  });
}

export function textSign(lines, { w = 1024, h = 256, bg = '#c8102e', fg = '#fff', font = '900' } = {}) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lh = h / lines.length;
    lines.forEach((l, i) => { g.font = `${font} ${lh * 0.66}px "Arial Narrow", Arial, sans-serif`; g.fillText(l, w / 2, lh * (i + 0.53), w * 0.92); });
  });
}

export function puffTexture() {
  return canvasTexture(64, 64, (g) => {
    const a = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    a.addColorStop(0, 'rgba(255,255,255,0.95)'); a.addColorStop(0.4, 'rgba(255,255,255,0.5)'); a.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  }, { srgb: false });
}
