// Television-style timing graphics.
import { formatTime, formatDelta, clamp } from '../core/math.js';
import { flagCSS } from '../game/field.js';

export class Hud {
  constructor(el, course) {
    this.el = el; this.c = course; const L = course.length, W = 300, H = 74, lo = course.def.finishAltitude, hi = course.def.startAltitude;
    const px = (s) => s / L * W, py = (s) => H - (course.at('y', s)) / (hi - lo) * (H - 6) - 2; this.px = px; this.py = py;
    let d = `M0 ${H}`; for (let s = 0; s <= L; s += 24) d += `L${px(s).toFixed(1)} ${py(s).toFixed(1)}`; d += `L${W} ${H}Z`;
    el.innerHTML = `<div class="rw"></div>
      <div class="sect"><b></b><span></span></div>
      <div class="prof"><svg viewBox="0 0 ${W} ${H}"><path d="${d}" fill="#dce9f5" opacity=".28"/><clipPath id="pc"><rect width="0" height="${H}"/></clipPath><path d="${d}" fill="#dce9f5" clip-path="url(#pc)"/>${course.def.splits.map((s) => `<path d="M${px(s)} ${H}V${py(s) - 5}" stroke="#d0142c" stroke-width="1.6"/>`).join('')}<circle r="4" fill="#4fb3ff" class="gh" visibility="hidden"/><circle r="5" fill="#d0142c" stroke="#fff" stroke-width="1.8" class="me"/></svg><div><span class="pn"></span><span class="pa"></span></div></div>
      <div class="plate"><div class="who"><span class="bib"></span><span class="nm"></span><span class="flag"></span></div><div class="clock">0:00.0</div><div class="delta"></div></div>
      <div class="speed"><b>0</b><span>km/h</span><div class="bars"><i></i></div></div>
      <div class="msg"></div><div class="count" hidden><i></i><i></i><i></i></div><div class="hint" hidden></div>`;
    const q = (s) => el.querySelector(s); this.q = { sect: q('.sect'), sb: q('.sect b'), ss: q('.sect span'), clip: q('#pc rect'), me: q('.me'), gh: q('.gh'), pn: q('.pn'), pa: q('.pa'), bib: q('.bib'), nm: q('.nm'), flag: q('.who .flag'), clock: q('.clock'), delta: q('.delta'), sp: q('.speed b'), bar: q('.bars i'), msg: q('.msg'), count: q('.count'), hint: q('.hint'), rw: q('.rw') };
    this.timers = {};
  }
  show(v) { this.el.hidden = !v; }
  #flash(k, ms) { clearTimeout(this.timers[k]); this.q[k].classList.add('on'); if (ms) this.timers[k] = setTimeout(() => this.q[k].classList.remove('on'), ms); }
  reset(name, nat, bib) { this.q.nm.textContent = name; this.q.flag.style.background = flagCSS(nat); this.q.bib.textContent = bib; this.section = -1; for (const k of ['sect', 'delta', 'msg']) { clearTimeout(this.timers[k]); this.q[k].classList.remove('on'); } this.q.count.hidden = this.q.hint.hidden = true; }
  message(t, sub = '', bad = false, ms = 1800) { this.q.msg.innerHTML = ''; this.q.msg.append(t); if (sub) { const s = document.createElement('small'); s.textContent = sub; this.q.msg.append(s); } this.q.msg.classList.toggle('bad', bad); this.#flash('msg', ms); }
  delta(d, label) { this.q.delta.innerHTML = `<div><small>${label}</small>${formatDelta(d)}</div>`; this.q.delta.classList.toggle('bad', d > 0); this.#flash('delta', 3800); }
  trap(kmh) { this.q.delta.innerHTML = `<div><small>Speed trap</small>${kmh.toFixed(1)} km/h</div>`; this.q.delta.classList.remove('bad'); this.#flash('delta', 2600); }
  count(n) { this.q.count.hidden = n < 0; [...this.q.count.children].forEach((e, i) => { e.className = n >= 3 ? 'g' : i < n ? 'r' : ''; }); }
  hint(t) { this.q.hint.hidden = !t; if (t) this.q.hint.textContent = t; }
  rewinding(v) { this.q.rw.classList.toggle('on', v); }
  update(st, time, ghostS, frozen) {
    const q = this.q, s = clamp(st.s, 0, this.c.length), i = this.c.sectionAt(st.s), sec = this.c.def.sections[i];
    q.clock.textContent = frozen ? formatTime(time) : formatTime(Math.floor(time * 10) / 10, 1); q.sp.textContent = Math.round(st.speed * 3.6);
    q.bar.style.width = `${clamp(st.air ? 0 : st.load / 3.5) * 100}%`;
    const x = this.px(s); q.clip.setAttribute('width', x); q.me.setAttribute('cx', x); q.me.setAttribute('cy', this.py(s));
    if (ghostS !== undefined) { q.gh.setAttribute('visibility', 'visible'); const g = clamp(ghostS, 0, this.c.length); q.gh.setAttribute('cx', this.px(g)); q.gh.setAttribute('cy', this.py(g)); } else q.gh.setAttribute('visibility', 'hidden');
    q.pn.textContent = sec.name; q.pa.textContent = `${Math.round(this.c.def.finishAltitude + Math.max(0, st.y))} m`;
    if (i !== this.section) { this.section = i; q.sb.textContent = sec.name; q.ss.textContent = sec.info; if (st.s < this.c.length) this.#flash('sect', 2800); }
  }
}
