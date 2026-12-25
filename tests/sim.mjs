// node tests/sim.mjs  -> runs the autopilot down every course and checks the numbers.
import { COURSES } from '../src/courses/index.js';
import { Course } from '../src/track/course.js';
import { Skier, Timing, SKIS, STEP_DT } from '../src/game/physics.js';
import { Autopilot } from '../src/game/autopilot.js';
import { formatTime } from '../src/core/math.js';

let bad = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) bad++; };
const verbose = process.argv.includes('-v');

for (const def of COURSES) {
  const t0 = performance.now();
  const c = new Course(def);
  console.log(`\n${def.name}: built in ${(performance.now() - t0).toFixed(0)} ms, gradient scale ${c.gradientScale.toFixed(3)}`);
  const drop = c.at('y', 0) - c.at('y', def.length);
  check(Math.abs(drop - (def.startAltitude - def.finishAltitude)) < 1.5, `vertical drop ${drop.toFixed(1)} m`);
  let mg = 0; for (let s = 0; s < def.length; s += 2) mg = Math.max(mg, c.at('g', s));
  check(Math.abs(mg - def.maxGradient) < 0.02, `steepest gradient ${(mg * 100).toFixed(0)} %`);
  // The course must not run into itself.
  let close = Infinity, where = '';
  for (let a = 0; a < c.n; a += 4) for (let b = a + 100; b < c.n; b += 4) { const d = Math.hypot(c.p.x[a] - c.p.x[b], c.p.z[a] - c.p.z[b]); if (d < close) { close = d; where = `${c.s0 + a * 2}/${c.s0 + b * 2}`; } }
  check(close > 116, `closest approach of the course to itself ${close.toFixed(0)} m (${where})`);
  console.log(`     start→finish: ${(c.at('x', def.length)).toFixed(0)} m east, ${(-c.at('z', def.length)).toFixed(0)} m north; grid ${c.grid.nx}×${c.grid.nz}`);

  // Nothing on the mountain may add energy: whatever the player holds, speed comes from height alone.
  for (const [name, change] of [['no absorbing', (i) => { i.absorb = 0; }], ['absorb held all the way', (i) => { i.absorb = 1; }], ['absorb tapped', (i, t) => { i.absorb = Math.sin(t * 9) > 0 ? 1 : 0; }], ['steering wildly in the air', (i, t, sk) => { if (sk.air) i.steer = Math.sin(t * 6); }]]) {
    const sk = new Skier(c), tm = new Timing(c), ap = new Autopilot(c, 0.5); let t = 0, gain = 0, last = 0;
    while (!tm.finished && !sk.crashed && t < 200) {
      const i = ap.input(sk); change(i, t, sk); const e = sk.speed ** 2 / 2 + 9.81 * sk.y; sk.step(i); t += STEP_DT; tm.update(sk, STEP_DT);
      if (sk.s > 20) gain += Math.max(0, sk.speed ** 2 / 2 + 9.81 * sk.y - e);
      for (const e2 of sk.events.splice(0)) if (e2.type === 'land') last = e2.len;
    }
    check(gain < 25 && tm.maxSpeed < def.expectedTop, `${name}: ${formatTime(tm.time)}, top ${tm.maxSpeed.toFixed(0)} km/h, energy from nowhere ${gain.toFixed(1)} J/kg, last jump ${last.toFixed(0)} m`);
  }

  for (const ski of SKIS) for (const skill of [1, 0.4]) {
    const sk = new Skier(c, ski), tm = new Timing(c), ap = new Autopilot(c, skill);
    let t = 0, top = 0, gmax = 0, latm = 0, off = 0, out = [], nextS = 0;
    while (!tm.finished && !sk.crashed && t < 200) {
      sk.step(ap.input(sk)); t += STEP_DT;
      for (const e of tm.update(sk, STEP_DT)) if (e.type === 'miss' || e.type === 'split' || e.type === 'trap') out.push(e.type === 'split' ? `split ${e.time.toFixed(2)}` : e.type === 'trap' ? `trap ${e.kmh.toFixed(0)}` : `MISS@${e.gate.s} d=${sk.d.toFixed(1)}`);
      for (const e of sk.events.splice(0)) if (e.type === 'land' && e.len > 5) out.push(`jump ${e.len.toFixed(0)}m/${e.air.toFixed(1)}s hit ${e.hit.toFixed(1)} @${sk.s.toFixed(0)}`); else if (e.type === 'crash') out.push(`CRASH ${e.reason} @${sk.s.toFixed(0)} d=${sk.d.toFixed(1)}`);
      top = Math.max(top, sk.speed * 3.6); if (!sk.air) gmax = Math.max(gmax, sk.load); latm = Math.max(latm, Math.abs(sk.lat)); off = Math.max(off, Math.abs(sk.d));
      if (verbose && ski.id === 'all' && skill === 1 && sk.s >= nextS) { console.log(`       s=${sk.s.toFixed(0).padStart(4)} t=${tm.time.toFixed(1).padStart(5)} v=${(sk.speed * 3.6).toFixed(0).padStart(3)} d=${sk.d.toFixed(1).padStart(5)} load=${sk.load.toFixed(1)} lat=${sk.lat.toFixed(0)} slip=${sk.slip.toFixed(2)} tuck=${sk.tuck.toFixed(1)} brake=${sk.brake.toFixed(1)} ${c.def.sections[c.sectionAt(sk.s)].name}`); nextS += 50; }
    }
    check(tm.finished && !tm.missed.length, `${ski.name}, skill ${skill}: ${formatTime(tm.time)}, top ${top.toFixed(0)} km/h, max load ${gmax.toFixed(1)}, side ${latm.toFixed(0)} m/s², off line ${off.toFixed(1)} m`);
    if (skill === 1 || !tm.finished || tm.missed.length) console.log('       ' + out.join(', '));
  }
}
process.exit(bad ? 1 : 0);
