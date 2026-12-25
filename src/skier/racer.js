// Puts a body into the world and animates it from a simulation or replay state.
import * as THREE from 'three/webgpu';
import { SkierBody, KITS } from './body.js';
import { blendPose, solve } from './pose.js';
import { clamp, damp, lerp, smoothstep } from '../core/math.js';

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();

export class Racer {
  constructor(scene, course, opts = {}) {
    this.course = course; this.body = new SkierBody(opts.kit || KITS.red, { bibText: course.def.world.bibText, ...opts }); this.group = this.body.root; scene.add(this.group);
    this.n = {}; this.reset();
  }
  reset() { this.lean = 0; this.load = 1; this.tuck = 0; this.brake = 0; this.air = 0; this.turn = 0; this.first = true; this.t = 0; this.cheer = 0; this.stand = 0; this.start = 0; this.tumble = 0; this.squash = 0; this.sv = 0; this.lie = 0; }

  /** st: simulation or replay state; mode: 'start' | 'run' | 'finish' */
  update(st, dt, mode = 'run') {
    this.t += dt;
    const c = this.course, n = c.normal(st.x, st.z, st.s, 0.9, this.n), k = this.first ? 1 : 0;
    const d = (a, b, r) => (k ? b : damp(a, b, r, dt));
    // Lean balances side force against load.
    const lean = clamp(Math.atan2(st.lat, 9.81 * Math.max(0.75, st.load) * 0.92), -1.02, 1.02) * (st.air ? 0.2 : 1);
    this.lean = d(this.lean, lean, st.air ? 3 : 10);
    this.tuck = d(this.tuck, st.tuck, 9); this.brake = d(this.brake, st.brake, 9); this.air = d(this.air, st.air ? 1 : 0, st.air ? 5 : 11);
    this.turn = d(this.turn, clamp(Math.abs(st.steer) * 0.7 + Math.abs(this.lean) * 0.6), 8);
    this.start = d(this.start, mode === 'start' ? 1 : 0, 5); this.stand = d(this.stand, mode === 'finish' ? 1 : 0, 2.2); this.cheer = d(this.cheer, mode === 'finish' && st.speed < 9 && st.happy ? 1 : 0, 3);
    this.tumble = d(this.tumble, st.crashed ? 1 : 0, 9);
    // Legs as a spring under load
    const target = clamp((st.load - 1) * 0.055, -0.06, 0.17) + (st.air ? 0.02 + 0.16 * st.absorb : 0.10 * st.absorb);
    this.sv += ((target - this.squash) * 260 - this.sv * 24) * Math.min(dt, 0.03); this.squash = clamp(this.squash + this.sv * Math.min(dt, 0.03), -0.09, 0.24);
    const rough = st.air ? 0 : clamp(st.speed / 38) * (0.006 + 0.012 * st.chatter);
    const jit = (a, b) => rough * (Math.sin(this.t * a) + 0.6 * Math.sin(this.t * b + 1));

    // Heading and surface make the ski frame; in the air the pitch follows the flight path.
    const sp = Math.max(0.1, st.speed), sh = Math.sin(st.heading), ch = -Math.cos(st.heading);
    if (st.air && !st.crashed) { const climb = clamp(st.vy / sp, -0.7, 0.3); Z.set(-sh * Math.sqrt(1 - climb * climb), -climb * 0.75 - 0.02, -ch * Math.sqrt(1 - climb * climb)).normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.crossVectors(Z, X); }
    else { Y.set(n.x, n.y, n.z); Z.set(-sh, 0, -ch); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); }
    Q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    if (k) this.group.quaternion.copy(Q); else this.group.quaternion.slerp(Q, 1 - Math.exp(-(st.air ? 5 : 26) * dt));
    this.group.position.set(st.x, st.y + jit(97, 61) * 0.5, st.z);

    const tk = this.tuck * (1 - this.brake) * (1 - 0.75 * this.air);
    const run = 1 - Math.max(this.start, this.stand);
    const w = [['tuck', tk * run], ['ready', Math.max(0, 1 - tk - this.turn * 0.8) * (1 - this.air) * run + 0.001], ['carve', (1 - tk) * this.turn * (1 - this.air) * run], ['brake', this.brake * 1.6 * (1 - this.air) * run], ['air', this.air * (1 - 0.35 * tk) * run], ['start', this.start * 3], ['stand', this.stand * (1 - this.cheer) * 3], ['cheer', this.stand * this.cheer * 3]].map(([a, b]) => [a, Math.max(0, b)]);
    const p = blendPose(w); this.fp = d(this.fp || 0, this.firstPerson ? 1 : 0, 8);
    // Helmet camera: carry the fists low and apart so they do not cover the course.
    if (this.fp > 0.001) { const f = this.fp * tk; p.hy -= 0.30 * f; p.hx += 0.15 * f; p.hz += 0.06 * f; }
    const push = st.push || 0;
    const r = solve(p, { lean: this.lean * (1 - this.tumble), squash: this.squash * run, twist: clamp(-st.steer * 0.16 * run, -0.2, 0.2), t: this.t, flail: this.tumble * clamp(1.2 - st.crashTime * 0.35, 0.05, 1), push, drag: this.turn * (1 - tk), spread: this.air * 0.12 * Math.sin(this.t * 7) + jit(53, 31), liftL: jit(71, 113), liftR: jit(83, 101) });
    if (this.tumble > 0.01) {
      // Roll over and over, then slide to a stop on the back.
      const ct = st.crashTime, turns = 7.5 * (1 - Math.exp(-ct * 0.9)), a = this.tumble;
      const e = new THREE.Quaternion().setFromAxisAngle(X.set(0.35, 0.2, 1).normalize(), turns * 2 * (st.steer >= 0 ? -1 : 1) + a * 1.45), off = new THREE.Vector3(0, 0.45, 0), pre = off.clone().applyQuaternion(e).multiplyScalar(-1);
      const move = (o) => { o.p.applyQuaternion(e).add(pre).add(off).add(X.set(0, 0.12 * Math.abs(Math.sin(turns)) - 0.1, 0)); o.q.premultiply(e); };
      const seen = new Set(); for (const key of Object.keys(r)) { const v = r[key]; for (const o of Array.isArray(v) ? v : [v]) if (!seen.has(o)) { seen.add(o); move(o); } }
    }
    this.body.apply(r); this.pose = r; this.first = false;
    this.group.updateMatrixWorld(true);
  }
  skiPoint(i, z, out) { return out.set(0, 0, z).applyMatrix4(this.body.skis[i].matrixWorld); }
  headPos(out) { return this.body.head.getWorldPosition(out); }
}
