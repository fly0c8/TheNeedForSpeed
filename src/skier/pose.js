// Skeleton and poses. The rig is solved from a few targets (pelvis, torso, feet, hands) with
// two-bone IK, so the skis always stay on the snow whatever the upper body does.
import * as THREE from 'three/webgpu';
import { clamp, lerp } from '../core/math.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const LEN = { thigh: 0.445, shin: 0.43, spine: 0.24, chest: 0.27, neck: 0.12, upper: 0.29, fore: 0.27, hip: 0.105, shoulder: 0.185 };
export const BONES = ['pelvis', 'spine', 'chest', 'head', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'upperL', 'foreL', 'upperR', 'foreR'];

/** Pose tables. Units are metres in ski space: x right, y up, -z forward. */
export const POSES = {
  tuck: { py: 0.60, pz: 0.25, torso: 0.13, curl: 0.10, head: 0.05, hx: 0.085, hy: 0.80, hz: -0.66, elbow: 0.55, stance: 0.42, pole: [0.10, -0.03, 1], wedge: 0 },
  ready: { py: 0.76, pz: 0.20, torso: 0.72, curl: 0.22, head: 0.02, hx: 0.40, hy: 0.92, hz: -0.42, elbow: 0.9, stance: 0.44, pole: [0.30, -0.42, 1], wedge: 0 },
  carve: { py: 0.70, pz: 0.21, torso: 0.50, curl: 0.18, head: 0.04, hx: 0.36, hy: 0.84, hz: -0.50, elbow: 0.8, stance: 0.46, pole: [0.24, -0.22, 1], wedge: 0 },
  brake: { py: 0.68, pz: 0.27, torso: 0.85, curl: 0.15, head: 0, hx: 0.56, hy: 0.92, hz: -0.34, elbow: 0.8, stance: 0.62, pole: [0.5, -0.4, 1], wedge: 0.13 },
  air: { py: 0.66, pz: 0.22, torso: 0.40, curl: 0.18, head: 0.05, hx: 0.42, hy: 0.80, hz: -0.50, elbow: 0.8, stance: 0.40, pole: [0.35, -0.12, 1], wedge: 0 },
  start: { py: 0.80, pz: 0.12, torso: 0.62, curl: 0.12, head: 0.04, hx: 0.40, hy: 0.95, hz: -0.62, elbow: 0.8, stance: 0.36, pole: [0.02, -1, 0.05], wedge: 0 },
  stand: { py: 0.90, pz: 0.05, torso: 1.36, curl: 0.05, head: 0, hx: 0.42, hy: 0.98, hz: -0.25, elbow: 0.8, stance: 0.42, pole: [0.2, -0.8, 0.6], wedge: 0.05 },
  cheer: { py: 0.91, pz: 0.03, torso: 1.50, curl: 0, head: -0.1, hx: 0.42, hy: 1.86, hz: -0.12, elbow: -0.3, stance: 0.46, pole: [0.35, 0.8, 0.3], wedge: 0.05 },
  // Used only to model the body: limbs apart so that the skin weights stay clean.
  rest: { py: 0.78, pz: 0.12, torso: 0.95, curl: 0.10, head: 0, hx: 0.62, hy: 1.02, hz: -0.42, elbow: 0.5, stance: 0.52, pole: [0.3, -0.4, 1], wedge: 0 },
};
export function blendPose(list) {
  const out = { pole: [0, 0, 0] }; let w = 0;
  for (const [, k] of list) w += k;
  for (const key of Object.keys(POSES.tuck)) if (key !== 'pole') out[key] = list.reduce((s, [p, k]) => s + POSES[p][key] * k, 0) / w;
  for (let i = 0; i < 3; i++) out.pole[i] = list.reduce((s, [p, k]) => s + POSES[p].pole[i] * k, 0) / w;
  return out;
}

const basis = (y, hint) => {
  const Y = y.clone().normalize(), X = V().crossVectors(Y, hint).normalize(), Z = V().crossVectors(X, Y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
};
function ik(a, c, l1, l2, hint) {
  const d = V().subVectors(c, a), L = clamp(d.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.997); d.normalize();
  const x = (L * L + l1 * l1 - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const n = hint.clone().addScaledVector(d, -hint.dot(d)).normalize();
  return { mid: a.clone().addScaledVector(d, x).addScaledVector(n, h), end: a.clone().addScaledVector(d, L) };
}

/**
 * m: { lean, squash, twist, flail, liftL, liftR }
 * Returns bone transforms by name plus ski and hand frames.
 */
export function solve(p, m = {}) {
  const lean = m.lean || 0, out = {};
  const roll = new THREE.Quaternion().setFromAxisAngle(V(0, 0, -1), lean); // positive = towards the right
  const half = p.stance / 2, flail = m.flail || 0, t = m.t || 0;
  const wob = (k, a) => flail * a * Math.sin(t * (9 + k * 2.3) + k * 2.1);
  const feet = [-1, 1].map((sg) => {
    // Inside ski a little ahead in the turn; both edges follow the lean.
    const ahead = -0.10 * sg * Math.sin(lean) - 0.02 * sg;
    const pos = V(sg * half + wob(sg + 3, 0.25), 0.03 + (sg < 0 ? m.liftL || 0 : m.liftR || 0) + Math.abs(wob(sg + 5, 0.35)), ahead + wob(sg + 7, 0.3));
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), sg * p.wedge).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, -1), lean * 1.04 - sg * p.wedge * 1.6));
    if (flail) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(wob(sg + 9, 0.9), wob(sg + 11, 0.7), wob(sg + 13, 0.8))));
    const ankle = V(0, 0.155, 0.045).applyQuaternion(q).add(pos);
    return { sg, pos, q, ankle };
  });
  const pelvis = V(0, p.py - (m.squash || 0), p.pz).applyQuaternion(roll);
  const upRoll = new THREE.Quaternion().setFromAxisAngle(V(0, 0, -1), lean * 0.66);      // angulation: the upper body stays more upright
  const yaw = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (m.twist || 0));
  const dir = (el) => V(0, Math.sin(el), -Math.cos(el)).applyQuaternion(yaw).applyQuaternion(upRoll);
  const side = V(1, 0, 0).applyQuaternion(yaw).applyQuaternion(upRoll);
  const hipSide = V(1, 0, 0).applyQuaternion(roll);
  // Keep both legs within reach
  for (let k = 0; k < 4; k++) for (const f of feet) {
    const hip = pelvis.clone().addScaledVector(hipSide, f.sg * LEN.hip), d = V().subVectors(hip, f.ankle), L = d.length(), max = (LEN.thigh + LEN.shin) * 0.985, min = 0.36;
    if (L > max) pelvis.addScaledVector(d, (max - L) / L); else if (L < min) pelvis.addScaledVector(d, (min - L) / L * 0.6);
  }
  const a = p.torso, d1 = dir(a + p.curl), d2 = dir(a - p.curl * 0.6), backHint = V().crossVectors(side, d1);
  const bone = (n, from, to, hint) => { out[n] = { p: from.clone(), q: basis(V().subVectors(to, from), hint), e: to.clone() }; };
  const s1 = pelvis.clone().addScaledVector(d1, LEN.spine), s2 = s1.clone().addScaledVector(d2, LEN.chest);
  bone('pelvis', pelvis, pelvis.clone().addScaledVector(d1, 0.1), backHint);
  bone('spine', pelvis, s1, backHint); bone('chest', s1, s2, backHint);
  // The head looks down the hill whatever the back does.
  const look = 0.62 * clamp(a, 0, 1.5) + 0.55 + p.head, hd = dir(clamp(look, 0.6, 1.5)), nk = s2.clone().addScaledVector(d2, 0.035);
  bone('head', nk, nk.clone().addScaledVector(hd, 0.2), V().crossVectors(side, hd));
  out.head.q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, -1), lean * 0.42).multiply(yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.10 + p.head));
  out.head.p.add(V(0, 0.02, -0.01));
  out.skis = [];
  for (const f of feet) {
    const n = f.sg < 0 ? 'L' : 'R', hip = pelvis.clone().addScaledVector(hipSide, f.sg * LEN.hip);
    const knee = ik(hip, f.ankle, LEN.thigh, LEN.shin, V(f.sg * 0.10, 0.25, -1).applyQuaternion(roll));
    bone('thigh' + n, hip, knee.mid, V(1, 0, 0)); bone('shin' + n, knee.mid, knee.end, V(1, 0, 0));
    out['foot' + n] = { p: f.ankle.clone(), q: f.q.clone(), e: f.ankle.clone() };
    out.skis.push({ p: f.pos, q: f.q });
  }
  out.hands = [];
  for (const sg of [-1, 1]) {
    const n = sg < 0 ? 'L' : 'R', sh = s2.clone().addScaledVector(side, sg * LEN.shoulder).addScaledVector(d2, -0.035);
    const push = m.push || 0;
    const h = V(sg * (p.hx + (m.spread || 0)) + wob(sg + 15, 0.5), p.hy - (m.squash || 0) * 0.8 + wob(sg + 17, 0.5) - push * 0.25, p.hz + push * 0.75).applyQuaternion(new THREE.Quaternion().slerp(upRoll, 1)).add(V(0, 0, 0));
    if (m.drag) { const inside = Math.sign(lean) === sg ? 1 : 0; h.y -= inside * m.drag * 0.14; h.y += (1 - inside) * m.drag * 0.05; }
    const el = ik(sh, h, LEN.upper, LEN.fore, V(sg * p.elbow, -0.75, 0.25).applyQuaternion(upRoll));
    bone('upper' + n, sh, el.mid, V(1, 0, 0.01)); bone('fore' + n, el.mid, el.end, V(1, 0, 0.01));
    const pd = V(p.pole[0] * sg, p.pole[1] + push * 0.4, p.pole[2] + push * 0.8).applyQuaternion(upRoll).normalize();
    out.hands.push({ p: el.end.clone(), q: new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), pd) });
  }
  return out;
}
