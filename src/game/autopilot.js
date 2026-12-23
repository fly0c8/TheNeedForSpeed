// A simple racer that follows the line. Used for the menu demo, the pace ghost and the tests.
import { clamp, wrapAngle } from '../core/math.js';

export class Autopilot {
  /** skill 0..1: how close to the limit it dares to go */
  constructor(course, skill = 1) { this.course = course; this.skill = skill; }
  input(sk) {
    const c = this.course, v = Math.max(6, sk.speed);
    const look = 5 + v * 0.42;
    let shift = 0;
    for (const g of c.gates) if (g.s > sk.s) { shift = g.shift * clamp(1 - (g.s - sk.s - 10) / 60); break; }
    const s = Math.min(sk.s + look, c.s1 - 4), h = c.at('h', s);
    const tx = c.at('x', s) + Math.cos(h) * shift - sk.x, tz = c.at('z', s) + Math.sin(h) * shift - sk.z;
    const travel = sk.speed > 4 ? Math.atan2(sk.vx, -sk.vz) : sk.heading;
    const err = wrapAngle(Math.atan2(tx, -tz) - travel);
    const need = 2 * v * v * Math.sin(err) / Math.hypot(tx, tz);   // pure pursuit
    const steer = clamp(need / (14.5 - 5 * sk.tuck) , -1, 1);
    // Brake only for curvature that the edges cannot hold.
    let brake = 0, curve = 0;
    for (let a = 0; a < 75; a += 5) {
      const k = Math.abs(c.at('k', sk.s + a)), lim = (12.5 + 3 * this.skill);
      const vm = Math.sqrt(lim / Math.max(1e-4, k));
      const allowed = Math.sqrt(vm * vm + 2 * 6 * a);
      if (v > allowed) brake = Math.max(brake, clamp((v - allowed) / 3));
      if (a < 35) curve = Math.max(curve, k * v * v);
    }
    const tuck = curve > 9 || brake > 0 ? 0 : 1;
    let absorb = 0;
    for (const j of c.def.jumps) if (j - sk.s > -3 && j - sk.s < v * 0.35) absorb = 1;
    if (sk.air && sk.airTime < 0.45) absorb = 1;
    return { steer, tuck, brake: sk.air ? 0 : brake, absorb };
  }
}
