// Ski dynamics. The racer is a point mass on two edges:
//   gravity, air drag (depends on stance), base friction, and a side force from the edges that
//   is limited by grip times normal force. Lighten the skis over a roll and they let go;
//   load them in a compression and they bite.
import { clamp, damp, lerp, wrapAngle } from '../core/math.js';

export const G = 9.81;
export const SKIS = [
  { id: 'glide', name: 'Glide 218', note: 'Fastest on the flats, reluctant in turns', friction: 0.90, grip: 0.95, turn: 0.95, stable: 1.0, bars: [5, 2, 3] },
  { id: 'all', name: 'Classic 216', note: 'Balanced, forgiving on every section', friction: 1.0, grip: 1.03, turn: 1.0, stable: 1.1, bars: [3, 3, 4] },
  { id: 'edge', name: 'Edge 212', note: 'Bites on the Steilhang, slower gliding', friction: 1.12, grip: 1.13, turn: 1.08, stable: 1.0, bars: [2, 5, 3] },
];
const MASS = 96, RHO = 1.09;
const ABSORB = 20;        // how much harder the legs can follow the snow while absorbing, m/s²
const ABSORB_ANGLE = 0.085; // how far absorbing may lower the flight path per jump, radians
export const STEP_DT = 1 / 120;

export class Skier {
  constructor(course, ski = SKIS[1]) {
    this.course = course; this.ski = ski;
    this.n = { x: 0, y: 1, z: 0 }; this.q = {};
    this.reset(-1.2);
  }

  reset(s, speed = 0) {
    const c = this.course, p = c.point(s, 0);
    this.x = p.x; this.y = p.y; this.z = p.z; this.s = s; this.d = 0;
    this.heading = p.h;
    c.normal(p.x, p.z, s, 0.6, this.n);
    const a = Math.atan(c.at('g', s));
    this.vx = Math.sin(p.h) * Math.cos(a) * speed; this.vz = -Math.cos(p.h) * Math.cos(a) * speed; this.vy = -Math.sin(a) * speed;
    this.speed = speed; this.air = false; this.airTime = 0; this.jumpStart = null;
    this.load = 1; this.lat = 0; this.slip = 0; this.tuck = 0; this.brake = 0; this.steer = 0; this.absorb = 0;
    this.crashed = false; this.crashTime = 0; this.spin = 0; this.crashReason = '';
    this.press = ABSORB_ANGLE; this.groundTime = 0;
    this.wobble = 0; this.landing = 0; this.lastJump = 0; this.chatter = 0;
    this.events = [];
  }

  /** input: { steer -1..1, tuck 0..1, brake 0..1, absorb 0/1 } */
  step(input, dt = STEP_DT) {
    const c = this.course, ski = this.ski;
    const n = this.n;
    this.steer = damp(this.steer, this.crashed ? 0 : clamp(input.steer, -1, 1), 11, dt);
    // A deep tuck and a hard edge exclude each other.
    const wantTuck = this.crashed ? 0 : input.tuck * (1 - input.brake) * (1 - 0.45 * Math.max(0, Math.abs(this.steer) - 0.45) / 0.55);
    this.tuck = damp(this.tuck, wantTuck, wantTuck > this.tuck ? 4 : 8, dt);
    this.brake = damp(this.brake, this.crashed ? 0 : input.brake, 9, dt);
    this.absorb = damp(this.absorb, input.absorb ? 1 : 0, 14, dt);
    this.wobble = Math.max(0, this.wobble - dt * 0.9 * ski.stable);
    this.landing = damp(this.landing, 0, 4, dt);

    const speed = this.speed;
    // Drag area in m²: racing tuck versus standing up in the wind.
    let cda = lerp(0.42, 0.222, this.tuck) + 0.2 * this.brake + 0.07 * Math.abs(this.steer) + 0.03 * this.absorb;
    if (this.crashed) cda = 0.7;
    const drag = 0.5 * RHO * cda * speed / MASS;
    let ax = -drag * this.vx, ay = -G - drag * this.vy, az = -drag * this.vz;

    if (!this.air) {
      this.groundTime += dt; if (this.groundTime > 0.5) this.press = ABSORB_ANGLE;
      const ice = c.at('ice', this.s);
      // Ski frame on the snow
      const sh = Math.sin(this.heading), ch = -Math.cos(this.heading);
      let fx = sh, fy = -(sh * n.x + ch * n.z) / n.y, fz = ch;
      const fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl;
      // right = forward × normal
      const rx = fy * n.z - fz * n.y, ry = fz * n.x - fx * n.z, rz = fx * n.y - fy * n.x;
      const vf = this.vx * fx + this.vy * fy + this.vz * fz;
      const vr = this.vx * rx + this.vy * ry + this.vz * rz;
      const N = Math.max(0, this.load) * G;
      const gr = -G * ry; // gravity pulling sideways across the skis
      const mu = this.crashed ? 0.32 : (1.95 - 0.42 * ice) * ski.grip * (1 - 0.3 * this.wobble) * (1 - 0.12 * this.tuck);
      let side = clamp(-vr / dt * 0.35 - gr, -mu * N, mu * N);
      const sliding = Math.abs(-vr / dt * 0.35 - gr) > mu * N;
      this.lat = damp(this.lat, side, 14, dt);
      ax += side * rx; ay += side * ry; az += side * rz;
      // Base friction, plus the cost of a working edge and of skidding.
      const skid = Math.min(1, Math.abs(vr) / 6);
      let fric = (0.034 * ski.friction + 0.0042 * Math.abs(side) + 0.10 * skid + 0.30 * this.brake + (this.crashed ? 0.42 : 0)) * N;
      if (vf < 0.5 && !this.crashed) fric *= clamp(vf / 0.5);
      if (this.crashed) { const v = speed + 1e-3; ax -= fric * this.vx / v; ay -= fric * this.vy / v; az -= fric * this.vz / v; }
      else { ax -= fric * fx; ay -= fric * fy; az -= fric * fz; }
      this.slip = damp(this.slip, Math.atan2(vr, Math.max(3, vf)), 12, dt);
      this.chatter = damp(this.chatter, (sliding ? 0.6 : 0) + skid * 0.5 + ice * Math.abs(side) / 30, 10, dt);

      if (!this.crashed) {
        // Steering asks for a sideways acceleration; the skis turn at the matching rate.
        const reach = lerp(17.5, 10.5, this.tuck) + 3.5 * this.brake;
        const wMax = Math.min(2.3, reach * ski.turn / Math.max(5, speed));
        let w = this.steer * wMax;
        // The tails wash back in line with the direction of travel.
        w += this.slip * (sliding ? 2.6 : 1.2);
        // Holding a line across the hill: edges, not steering, carry the cross slope.
        this.heading = wrapAngle(this.heading + w * dt);
        if (Math.abs(this.slip) > 0.75 && speed > 12) this.crash('Lost the edge');
      } else this.heading = wrapAngle(this.heading + this.spin * dt);
      // Push out of the start gate.
      if (!this.crashed && this.s < 14 && speed < 9) { ax += fx * 3.4; ay += fy * 3.4; az += fz * 3.4; }
    } else {
      this.airTime += dt; this.groundTime = 0;
      this.lat = damp(this.lat, 0, 5, dt);
      this.slip = damp(this.slip, 0, 2, dt);
      this.chatter = damp(this.chatter, 0, 10, dt);
      if (!this.crashed) {
        // In the air the racer can only pre-rotate a little towards the next turn.
        const want = Math.atan2(this.vx, -this.vz) + this.steer * 0.3;
        this.heading = wrapAngle(this.heading + wrapAngle(want - this.heading) * (1 - Math.exp(-2.2 * dt)));
        // Leaning into a turn bends the path a little; it must not push the racer along.
        const side = this.steer * 1.5, vh = Math.hypot(this.vx, this.vz) + 1e-6;
        ax += -this.vz / vh * side; az += this.vx / vh * side;
        // "Swallowing" the lip: press the skis down early in the flight. The path turns, the speed stays.
        if (this.absorb > 0.3 && this.press > 0 && this.airTime < 0.5) {
          const a = Math.min(this.press, 0.3 * this.absorb * dt), climb = Math.atan2(this.vy, vh) - a, v = Math.hypot(vh, this.vy);
          this.press -= a;
          this.vy = Math.sin(climb) * v; const k = Math.cos(climb) * v / vh; this.vx *= k; this.vz *= k;
        }
      }
    }

    this.vx += ax * dt; this.vy += ay * dt; this.vz += az * dt;
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;

    const q = c.project(this.x, this.z, this.s, this.q);
    this.s = q.s; this.d = q.d;
    const ground = c.heightSD(q.f, q.d, this.x, this.z);
    c.normal(this.x, this.z, this.s, 0.7, n);
    const gap = (this.y - ground) * n.y;
    const vn = this.vx * n.x + this.vy * n.y + this.vz * n.z;

    if (this.air) {
      if (gap <= 0) {
        this.air = false; this.y = ground;
        const hit = -vn, len = this.jumpStart ? Math.hypot(this.x - this.jumpStart.x, this.y - this.jumpStart.y, this.z - this.jumpStart.z) : 0;
        this.vx -= vn * n.x; this.vy -= vn * n.y; this.vz -= vn * n.z;
        const travel = Math.atan2(this.vx, -this.vz), off = Math.abs(wrapAngle(this.heading - travel));
        this.landing = clamp(hit / 11);
        this.load = 1 + hit * 0.25;
        this.lastJump = len;
        const cushion = 1 - 0.3 * this.absorb;
        if (!this.crashed) {
          const loss = clamp((hit * cushion - 2.5) * 0.007, 0, 0.14);
          this.vx *= 1 - loss; this.vy *= 1 - loss; this.vz *= 1 - loss;
          this.wobble = clamp(this.wobble + (hit * cushion - 5) * 0.09 + Math.max(0, off - 0.18) * 1.5, 0, 1);
          if (hit * cushion > 15.5) this.crash('Landed too hard');
          else if (off > 0.72 && speed > 12) this.crash('Landed sideways');
        }
        if (len > 6 || hit > 3) this.events.push({ type: 'land', hit, len, air: this.airTime });
        this.airTime = 0; this.jumpStart = null;
      }
    } else {
      // Falling away faster than gravity can follow: the skis leave the snow. The legs hold contact
      // over gentle rolls. Absorbing holds it further over the lip, so the racer takes off later and
      // already points downhill: a shorter flight.
      const hold = (1.8 + ABSORB * this.absorb) * dt;
      if (vn > hold) {
        this.air = true; this.airTime = 0; this.load = 0;
        this.jumpStart = { x: this.x, y: this.y, z: this.z };
        this.events.push({ type: 'takeoff' });
      } else {
        this.y = ground;
        const dv = -vn;
        this.vx -= vn * n.x; this.vy -= vn * n.y; this.vz -= vn * n.z;
        this.load = damp(this.load, clamp(dv / dt / G, 0, 5), 30, dt);
      }
    }
    this.speed = Math.hypot(this.vx, this.vy, this.vz);

    if (this.crashed) { this.crashTime += dt; this.spin = damp(this.spin, 0, 0.5, dt); }
    // Safety nets
    const wr = c.at('wr', this.s) - 0.5, wl = c.at('wl', this.s) - 0.5;
    const over = this.d > wr ? this.d - wr : this.d < -wl ? this.d + wl : 0;
    if (over) {
      const h = c.at('h', this.s), ox = Math.cos(h) * Math.sign(over), oz = Math.sin(h) * Math.sign(over);
      const vo = this.vx * ox + this.vz * oz;
      this.x -= ox * Math.abs(over); this.z -= oz * Math.abs(over);
      if (!this.air) this.y = c.height(this.x, this.z, this.s);
      if (vo > 0) {
        this.vx -= ox * vo * 1.15; this.vz -= oz * vo * 1.15;
        this.events.push({ type: 'net', hit: vo });
        if (!this.crashed) {
          if (vo > 4.5) this.crash('Into the safety net');
          else { this.vx *= 0.985; this.vz *= 0.985; this.wobble = Math.min(1, this.wobble + 0.25); const t = Math.atan2(this.vx, -this.vz); this.heading += wrapAngle(t - this.heading) * 0.3; }
        } else { this.vx *= 0.6; this.vz *= 0.6; }
      }
    }
  }

  crash(reason) {
    if (this.crashed) return;
    this.crashed = true; this.crashTime = 0; this.crashReason = reason;
    this.spin = (this.steer || Math.sign(this.slip) || 1) > 0 ? 5 : -5;
    this.events.push({ type: 'crash', reason });
  }
}

/** Tracks clock, gates and split times for one run. */
export class Timing {
  constructor(course) { this.course = course; this.reset(); }
  reset(s = 0, time = 0) {
    this.time = time; this.running = false; this.finished = false; this.maxSpeed = 0;
    this.splits = []; this.traps = {}; this.missed = []; this.prevS = s; this.prevD = 0;
    this.nextGate = this.course.gates.findIndex((g) => g.s > s); if (this.nextGate < 0) this.nextGate = this.course.gates.length;
    this.nextSplit = this.course.def.splits.filter((q) => q <= s).length;
    this.splits = new Array(this.nextSplit).fill(null);
  }
  snapshot() { return JSON.stringify({ ...this, course: undefined }); }
  restore(j) { Object.assign(this, JSON.parse(j)); }
  /** Returns events: gate, miss, split, trap, finish. */
  update(sk, dt) {
    const ev = [], L = this.course.length;
    if (!this.running && !this.finished && sk.s >= 0) this.running = true;
    if (!this.running) { this.prevS = sk.s; this.prevD = sk.d; return ev; }
    this.time += dt;
    const ds = sk.s - this.prevS;
    const cross = (s) => this.prevS < s && sk.s >= s;
    const back = (s) => (ds > 1e-6 ? (sk.s - s) / ds * dt : 0);
    while (this.nextGate < this.course.gates.length && sk.s >= this.course.gates[this.nextGate].s) {
      const g = this.course.gates[this.nextGate++];
      const ok = sk.d > g.left - 0.15 && sk.d < g.right + 0.15;
      if (!ok) this.missed.push(g.index);
      ev.push({ type: ok ? 'gate' : 'miss', gate: g });
    }
    const sp = this.course.def.splits;
    if (this.nextSplit < sp.length && cross(sp[this.nextSplit])) {
      const t = this.time - back(sp[this.nextSplit]);
      this.splits.push(t); ev.push({ type: 'split', index: this.nextSplit++, time: t });
    }
    const kmh = sk.speed * 3.6; if (kmh > this.maxSpeed) this.maxSpeed = kmh;
    for (const t of this.course.def.speedTraps) if (cross(t.s)) { this.traps[t.name] = kmh; ev.push({ type: 'trap', trap: t, kmh }); }
    if (sk.s >= L) { this.time -= back(L); this.running = false; this.finished = true; ev.push({ type: 'finish', time: this.time }); }
    this.prevS = sk.s; this.prevD = sk.d;
    return ev;
  }
}
