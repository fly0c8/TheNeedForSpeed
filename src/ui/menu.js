// Main menu, pause and result panels. Fully usable with pad, keyboard or mouse.
import { formatTime, formatDelta } from '../core/math.js';
import { flagCSS } from '../game/field.js';

const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

export class Menu {
  constructor(root, sound) { this.root = root; this.sound = sound; this.items = []; this.i = 0; }
  clear() { this.root.innerHTML = ''; this.items = []; this.open = false; this.onBack = null; }
  sel(i) { const n = this.items.length; if (!n) return; this.i = (i + n) % n; this.items.forEach((x, k) => x.el.classList.toggle('sel', k === this.i)); const it = this.items[this.i]; if (this.note) this.note.textContent = it.note ? it.note() : ''; it.el.scrollIntoView?.({ block: 'nearest' }); }
  nav(a) {
    if (!this.open) return false; const it = this.items[this.i];
    if (a.up || (this.flat && a.left)) { this.sel(this.i - 1); this.sound.click(); } if (a.down || (this.flat && a.right)) { this.sel(this.i + 1); this.sound.click(); }
    if (!this.flat && (a.left || a.right) && it.step) { it.step(a.left ? -1 : 1); this.sound.click(); }
    if (a.confirm) { this.sound.ok(); if (it.go) it.go(); else it.step?.(1); } else if (a.back && this.onBack) this.onBack();
    return true;
  }
  #bind() { this.items.forEach((x, k) => { x.el.addEventListener('pointerenter', () => this.sel(k)); x.el.addEventListener('click', () => { this.sound.unlock(); this.sound.ok(); if (x.go) x.go(); else x.step(1); }); }); }

  /** rows: [{ label, values: [[id, text, note]], get, set, go }] */
  main({ title, sub, rows, pad }) {
    this.clear(); this.open = true; this.flat = false;
    const m = el(`<div class="menu"><h1>${title}</h1><p class="sub">${sub}</p></div>`); this.root.append(m);
    for (const r of rows) {
      if (r.go) { const e = el(`<div class="row go"><span>${r.label}</span></div>`); m.append(e); this.items.push({ el: e, go: r.go, note: () => r.note?.() || '' }); continue; }
      const e = el(`<div class="row"><span>${r.label}</span><span class="v"><button tabindex="-1" aria-label="Previous">◂</button><span></span><button tabindex="-1" aria-label="Next">▸</button></span></div>`), t = e.querySelector('.v span');
      const cur = () => Math.max(0, r.values.findIndex((v) => v[0] === r.get())), draw = () => { t.textContent = r.values[cur()][1]; };
      const it = { el: e, step: (d) => { const n = r.values.length; r.set(r.values[(cur() + d + n) % n][0]); draw(); if (this.note) this.note.textContent = it.note(); }, note: () => r.values[cur()][2] || '' };
      e.querySelector('button').addEventListener('click', (ev) => { ev.stopPropagation(); it.step(-1); }); draw(); m.append(e); this.items.push(it);
    }
    this.note = el('<p class="note"></p>'); m.append(this.note);
    m.append(el(`<div class="keys"><span></span><b>Xbox controller</b><b>Keyboard</b>${[['Steer', 'Left stick', '← →'], ['Tuck', 'RT or A', '↑'], ['Brake', 'LT or B', '↓'], ['Absorb jumps', 'X or RB', 'Space'], ['Rewind (training)', 'LB', 'Backspace'], ['Camera', 'Y, right stick to look', 'C'], ['Restart / pause', 'View / Menu', 'R / Esc']].map((r) => r.map((c) => `<span>${c}</span>`).join('')).join('')}</div>`));
    this.padEl = el('<p class="padst"></p>'); m.append(this.padEl); this.setPad(pad); this.#bind(); this.sel(0);
  }
  setPad(on) { if (!this.padEl) return; this.padEl.className = on ? 'padst on' : 'padst'; this.padEl.textContent = on ? 'Controller connected' : 'No controller found. Connect one and press any button.'; }

  panel({ head, sub = '', big = '', table = '', acts, center = false, back, bad }) {
    this.clear(); this.open = true; this.flat = true; this.note = null; this.padEl = null; this.onBack = back;
    const p = el(`<section class="panel ${center ? 'center' : ''}"><header><h2>${head}</h2><p>${sub}</p></header>${big ? `<div class="big">${big}</div>` : ''}${table}<div class="acts"></div></section>`), a = p.querySelector('.acts');
    for (const [t, go] of acts) { const b = el(`<button>${t}</button>`); a.append(b); this.items.push({ el: b, go }); }
    this.root.append(p); this.#bind(); this.sel(0);
  }
  static results(list, me) {
    const lead = list[0].time, rows = list.map((r, i) => [r, i]).filter(([r, i]) => i < 10 || r === me);
    return `<table>${rows.map(([r, i]) => `<tr class="${r === me ? 'me' : ''}"><td class="n">${i + 1}</td><td><span class="flag" style="background:${flagCSS(r.nat)}"></span></td><td>${r.name}</td><td class="n">${i ? formatDelta(r.time - lead) : formatTime(r.time)}</td></tr>`).join('')}</table>`;
  }
  static splits(names, mine, ref, label) {
    return `<table><tr><td>Split</td><td class="n">Time</td><td class="n">${label}</td></tr>${mine.map((t, i) => t == null ? '' : `<tr><td>${names[i]}</td><td class="n">${formatTime(t)}</td><td class="n ${ref?.[i] ? (t <= ref[i] ? 'g' : 'b') : ''}">${ref?.[i] ? formatDelta(t - ref[i]) : ''}</td></tr>`).join('')}</table>`;
  }
}
