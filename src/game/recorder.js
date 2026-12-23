// Records a run at 30 Hz for ghosts, replays and rewinding.
import { wrapAngle, lerp, clamp } from '../core/math.js';

const F = ['x', 'y', 'z', 'heading', 's', 'speed', 'vy', 'lat', 'load', 'tuck', 'brake', 'steer', 'absorb', 'air', 'slip', 'chatter', 'crashed', 'crashTime', 'time'];
export const RATE = 30;

export class Recording {
  constructor(data = [], meta = {}) { this.d = data; this.meta = meta; this.n = data.length / F.length; }
  push(sk, time) { for (const f of F) this.d.push(f === 'time' ? time : Number(sk[f])); this.n++; }
  get duration() { return (this.n - 1) / RATE; }
  truncate(n) { this.d.length = n * F.length; this.n = n; }
  /** State at recording time t (seconds since the first frame). */
  sample(t, out = {}) {
    if (!this.n) return null;
    const f = clamp(t * RATE, 0, this.n - 1.001), i = Math.max(0, f | 0), u = f - i, a = i * F.length, b = Math.min(this.n - 1, i + 1) * F.length;
    F.forEach((k, j) => { const p = this.d[a + j], q = this.d[b + j]; out[k] = k === 'heading' ? p + wrapAngle(q - p) * u : k === 'air' || k === 'crashed' ? p > 0.5 : lerp(p, q, u); });
    return out;
  }
  /** Frame offset so that clock time 0 lines up between recordings. */
  startOffset() { const j = F.length - 1; for (let i = 0; i < this.n; i++) if (this.d[i * F.length + j] > 0) return (i - 1) / RATE; return 0; }
  toJSON() {
    const u = new Uint8Array(Float32Array.from(this.d).buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return { meta: this.meta, v: 1, f: F.length, b: btoa(s) };
  }
  static from(j) { if (!j || j.f !== F.length) return null; const s = atob(j.b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Recording([...new Float32Array(u.buffer)], j.meta); }
}
