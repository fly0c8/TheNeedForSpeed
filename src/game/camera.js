// Chase, far, helmet and trackside TV cameras.
import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smoothstep } from '../core/math.js';

export const VIEWS = ['chase', 'far', 'helmet'];
const T = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3();

export class CameraRig {
  constructor(camera, course) {
    this.cam = camera; this.course = course; this.view = 'chase'; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, -1); this.look = new THREE.Vector3(); this.cut = true; this.shake = 0; this.roll = 0; this.t = 0; this.orbit = 0;
    const w = (s, side) => course.at(side < 0 ? 'wl' : 'wr', s);
    // [position along the course, side, height]
    this.tv = [[34, 1, 2.2], [120, -1, 3], [252, 1, 2.6], [330, -1, 6], [430, -1, 5], [540, 1, 5], [690, 1, 4], [748, -1, 2.2], [860, 1, 3.5], [1060, -1, 2.6], [1240, 1, 3], [1340, -1, 3], [1530, 1, 5], [1652, -1, 2.4], [1770, 1, 4.5], [1900, 1, 4], [2020, -1, 4], [2170, 1, 3], [2320, -1, 3.5], [2440, 1, 4.5], [2560, -1, 4], [2690, 1, 6], [2800, 1, 5], [2900, 1, 5], [3000, -1, 7], [3110, 1, 3.4], [3240, -1, 2.6], [3335, 1, 3.4], [3420, -1, 5]]
      .map(([s, side, h]) => { const p = course.point(s, side * (w(s, side) - 1.6)); return { s, p: new THREE.Vector3(p.x, p.y + h, p.z) }; });
  }
  reset() { this.cut = true; }
  #ground(v, min) { const y = this.course.height(v.x, v.z) + min; if (v.y < y) v.y = y; }

  update(st, racer, dt, mode) {
    this.t += dt; const c = this.cam, k = this.cut, view = mode || this.view, v = clamp(st.speed / 40);
    let fov = 60; T.set(st.x, st.y, st.z);
    if (view === 'tv') {
      let i = this.tv.findIndex((q) => q.s > st.s - 34); if (i < 0) i = this.tv.length - 1;
      const cut = i !== this.tvI || k; this.tvI = i; const q = this.tv[i];
      P.copy(T); P.y += 0.85; this.look.copy(cut ? P : this.look.lerp(P, 1 - Math.exp(-14 * dt)));
      c.position.copy(q.p); c.up.set(0, 1, 0); c.lookAt(this.look); const dist = c.position.distanceTo(P);
      fov = clamp(2 * Math.atan(3.4 / dist) * 57.3, 7, 62); c.fov = cut ? fov : damp(c.fov, fov, 5, dt); c.updateProjectionMatrix(); this.cut = false; return;
    }
    if (view === 'finish') {
      const p = this.course.point(Math.min(st.s + 7, this.course.s1 - 16), st.d > 0 ? -4 : 4); P.set(p.x, p.y + 1.7, p.z); if (k) this.pos.copy(P); else this.pos.lerp(P, 1 - Math.exp(-1.6 * dt));
      this.#ground(this.pos, 1); c.position.copy(this.pos); T.y += 1.15; if (k) this.look.copy(T); else this.look.lerp(T, 1 - Math.exp(-6 * dt)); c.up.set(0, 1, 0); c.lookAt(this.look); c.fov = damp(c.fov, 42, 2, dt); c.updateProjectionMatrix(); this.cut = false; return;
    }
    const h = st.heading, vh = Math.hypot(st.vx ?? 0, st.vz ?? 0);
    const g = Math.atan(this.course.at('g', st.s + 3)), fx = vh > 3 && !st.crashed ? st.vx / vh : Math.sin(h), fz = vh > 3 && !st.crashed ? st.vz / vh : -Math.cos(h);
    D.set(fx * Math.cos(g), -Math.sin(g) * 0.86, fz * Math.cos(g)).normalize();
    if (k) this.dir.copy(D); else if (!st.crashed) this.dir.lerp(D, 1 - Math.exp(-(view === 'helmet' ? 12 : 5.5) * dt)).normalize();
    this.orbit = damp(this.orbit, st.look || 0, 6, dt);
    const chat = st.air ? 0 : (0.25 + st.chatter) * v * v; this.shake = damp(this.shake, chat + st.landing * 2.2, 14, dt);
    const n = (a) => Math.sin(this.t * a) + Math.sin(this.t * a * 1.71 + 2);
    if (view === 'helmet') {
      racer.headPos(P); D.copy(this.dir); if (this.orbit) D.applyAxisAngle(U.set(0, 1, 0), -this.orbit * 1.4);
      c.position.copy(P).addScaledVector(D, 0.12); c.position.y += 0.05 + n(47) * 0.007 * this.shake; this.roll = damp(this.roll, racer.lean * 0.55, 9, dt); fov = 74 + 20 * v;
      this.look.copy(c.position).addScaledVector(D, 10); c.up.set(0, 1, 0).applyAxisAngle(D, this.roll); c.lookAt(this.look);
    } else {
      const far = view === 'far', dist = (far ? 8.4 : 4.1) + v * (far ? 2 : 0.7), up = (far ? 2.9 : 1.62) - 0.25 * v;
      D.copy(this.dir); if (this.orbit) D.applyAxisAngle(U.set(0, 1, 0), -this.orbit * 2.4);
      P.copy(T).addScaledVector(D, -dist); P.y += up; this.pos.copy(P); this.#ground(this.pos, 0.9);
      if (k) this.sy = this.pos.y - st.y; else this.sy = damp(this.sy, this.pos.y - st.y, 6, dt); this.pos.y = Math.max(st.y + this.sy, this.pos.y - 0.6);
      c.position.copy(this.pos); c.position.y += n(41) * 0.012 * this.shake; c.position.x += n(37) * 0.008 * this.shake;
      this.look.copy(T).addScaledVector(this.orbit ? D : this.dir, far ? 7 : 5); this.look.y += far ? 0.6 : 0.75;
      this.roll = damp(this.roll, racer.lean * 0.13, 6, dt); c.up.set(0, 1, 0).applyAxisAngle(this.dir, this.roll); c.lookAt(this.look); fov = 55 + 15 * v * v + 3 * st.tuck * v;
    }
    c.fov = k ? fov : damp(c.fov, fov, 5, dt); c.updateProjectionMatrix(); this.cut = false;
  }
}
