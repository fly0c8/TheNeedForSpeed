// All sound is synthesised: wind, edges on ice, start beeps, crowd, cowbells, landings.
import { clamp } from '../core/math.js';

export class Sound {
  constructor() { this.ctx = null; this.vol = 0.8; this.bellT = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 3, buf = this.noise = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const layer = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.master); s.start(); return { f: fl, g }; };
    this.wind = layer('bandpass', 400, 0.6); this.whistle = layer('bandpass', 1100, 5); this.glide = layer('lowpass', 260, 0.7); this.edge = layer('bandpass', 2600, 0.8); this.ice = layer('highpass', 5200, 0.6);
    this.crowd = layer('bandpass', 850, 1.1); this.crowd2 = layer('bandpass', 1500, 2.2); this.#recordings();
  }
  /**
   * Real recordings, if there are any: assets/crowd.* loops near the spectators and assets/finish.* plays at the finish.
   * Without them the synthesised murmur and cowbells stay.
   */
  async #recordings() {
    const get = async (name) => {
      for (const ext of ['mp3', 'ogg', 'wav', 'm4a']) {
        try { const r = await fetch(`assets/${name}.${ext}`); if (r.ok) return this.#prepare(await this.ctx.decodeAudioData(await r.arrayBuffer()), name === 'crowd'); }
        catch (e) { console.warn(`assets/${name}.${ext} could not be read`, e); }
      }
      return null;
    };
    const crowd = await get('crowd');
    if (crowd) { const s = this.ctx.createBufferSource(), g = this.fansGain = this.ctx.createGain(); g.gain.value = 0; s.buffer = crowd; s.loop = true; s.connect(g); g.connect(this.master); s.start(); }
    this.finishClip = await get('finish');
  }
  /** Same loudness for every file, and for loops a cross-fade from the end into the start. */
  #prepare(b, loop) {
    const n = b.length, fade = loop ? Math.min(n >> 2, b.sampleRate * 2) : 0, out = this.ctx.createBuffer(b.numberOfChannels, n - fade, b.sampleRate); let sum = 0, peak = 1e-4;
    for (let c = 0; c < b.numberOfChannels; c++) {
      const s = b.getChannelData(c), d = out.getChannelData(c); d.set(s.subarray(0, n - fade));
      for (let i = 0; i < fade; i++) d[i] = s[i] * Math.sin(i / fade * Math.PI / 2) + s[n - fade + i] * Math.cos(i / fade * Math.PI / 2);
      for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; peak = Math.max(peak, Math.abs(d[i])); }
    }
    const k = Math.min(0.16 / Math.sqrt(sum / (n - fade) / b.numberOfChannels + 1e-9), 1 / peak, 12);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k; }
    return out;
  }
  set(l, g, f, t = 0.05) { const n = this.ctx.currentTime; l.g.gain.setTargetAtTime(g, n, t); if (f) l.f.frequency.setTargetAtTime(f, n, t); }
  volume(v) { this.vol = v; if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }

  update(dt, st, crowd) {
    if (!this.ctx) return; const v = st ? clamp(st.speed / 42) : 0, gr = st && !st.air ? 1 : 0, e = st ? clamp(Math.abs(st.lat) / 18) : 0, sk = st ? clamp(Math.abs(st.slip) * 3 + st.brake) : 0;
    this.set(this.wind, 0.02 + v * v * 0.55 * (st && st.tuck > 0.6 ? 0.8 : 1), 260 + v * 900); this.set(this.whistle, v * v * v * 0.10, 700 + v * 1100);
    this.set(this.glide, gr * v * 0.42 * (1 + (st?.chatter || 0)), 160 + v * 380); this.set(this.edge, gr * (e * e * 0.30 + sk * 0.3) * Math.min(1, v * 3), 1700 + e * 1700); this.set(this.ice, gr * v * (e * 0.10 + (st?.chatter || 0) * 0.16), 0);
    if (this.fansGain) this.fansGain.gain.setTargetAtTime(crowd * 1.5, this.ctx.currentTime, 0.35);
    const w = (this.fansGain ? 0.2 : 1) * crowd * (0.85 + 0.15 * Math.sin(this.ctx.currentTime * 2.3)); this.set(this.crowd, w * 0.34, 0, 0.3); this.set(this.crowd2, w * 0.17, 0, 0.3);
    this.bellT -= dt * crowd * 9; if (crowd > 0.08 && this.bellT < 0) { this.bellT = 0.5 + Math.random() * 1.5; this.bell(crowd); }
  }
  tone(f, dur, gain = 0.2, type = 'sine', slide = 0) {
    if (!this.ctx) return; const c = this.ctx, n = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); if (slide) o.frequency.exponentialRampToValueAtTime(slide, n + dur);
    g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(gain, n + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, n + dur); o.connect(g); g.connect(this.master); o.start(n); o.stop(n + dur + 0.05);
  }
  burst(dur, gain, freq, type = 'lowpass') {
    if (!this.ctx) return; const c = this.ctx, n = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, n); g.gain.exponentialRampToValueAtTime(0.0001, n + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(n, Math.random() * 2, dur + 0.1);
  }
  beep(final) { this.tone(final ? 1320 : 880, final ? 0.6 : 0.16, 0.25, 'square'); }
  bell(v) { const f = 520 + Math.random() * 420, g = 0.05 * clamp(v * 1.4); for (const [m, a] of [[1, 1], [2.72, 0.6], [4.1, 0.35]]) this.tone(f * m, 0.28, g * a, 'triangle'); }
  land(h) { this.burst(0.35, clamp(h / 12) * 0.9, 210); this.burst(0.5, clamp(h / 14) * 0.35, 1900, 'bandpass'); this.tone(80, 0.25, clamp(h / 12) * 0.5, 'sine', 38); }
  gate() { this.burst(0.09, 0.5, 1500, 'bandpass'); this.tone(210, 0.12, 0.2, 'triangle', 120); }
  push() { this.burst(0.22, 0.35, 900, 'bandpass'); }
  net() { this.burst(0.6, 0.7, 700); }
  crash() { this.burst(1.1, 0.9, 420); this.burst(0.7, 0.4, 2400, 'bandpass'); }
  click() { this.tone(620, 0.05, 0.05, 'triangle'); }
  ok() { this.tone(740, 0.1, 0.1, 'triangle'); setTimeout(() => this.tone(1110, 0.16, 0.1, 'triangle'), 70); }
  split(good) { this.tone(good ? 990 : 420, 0.18, 0.1, 'triangle'); }
  cheer() {
    if (this.finishClip) { const s = this.ctx.createBufferSource(); s.buffer = this.finishClip; s.connect(this.master); s.start(); return; }
    this.burst(3, 0.5, 1100, 'bandpass'); for (let i = 0; i < 9; i++) setTimeout(() => this.bell(1), i * 170); }
}
