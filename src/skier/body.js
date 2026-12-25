// Builds the racer: a smooth skinned body from a distance field, plus helmet, skis and poles.
import * as THREE from 'three/webgpu';
import { attribute, texture, mix, uniform, vec3, float, positionViewDirection, normalView, dot } from 'three/tsl';
import { BONES, LEN, POSES, solve } from './pose.js';
import { mergeGeometries, paint } from '../core/geometry.js';
import { clamp, smoothstep, lerp } from '../core/math.js';
import { canvasTexture } from '../world/textures.js';

const H = 0.0145;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

function capsule(a, b, r0, r1) { // tapered, approximate distance; returns [distance, t]
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, L2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => { const px = x - a.x, py = y - a.y, pz = z - a.z, t = clamp((px * bx + py * by + pz * bz) / L2); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r0 + (r1 - r0) * t); };
}

let cached;
function skin() {
  if (cached) return cached;
  const P = solve(POSES.rest), S = [];
  const seg = (bone, a, b, r0, r1, zone, k = 0.05) => S.push({ bone: BONES.indexOf(bone), f: capsule(a, b, r0, r1), zone, k });
  const loc = (b, x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(P[b].q).add(P[b].p);
  seg('pelvis', P.thighL.p, P.thighR.p, 0.112, 0.112, 'hip', 0.07);
  seg('spine', P.spine.p, P.spine.e, 0.118, 0.128, 'torso', 0.09);
  for (const x of [-0.055, 0.055]) seg('chest', loc('chest', x, 0.0, 0), loc('chest', x * 1.2, LEN.chest * 0.78, 0), 0.115, 0.108, 'torso', 0.09);
  seg('chest', P.upperL.p, P.upperR.p, 0.066, 0.066, 'torso', 0.07);
  seg('chest', P.chest.e, P.head.p, 0.06, 0.056, 'neck', 0.05);
  for (const n of ['L', 'R']) {
    const th = P['thigh' + n], sh = P['shin' + n], ft = P['foot' + n], up = P['upper' + n], fo = P['fore' + n];
    seg('thigh' + n, th.p, th.e, 0.098, 0.066, 'thigh', 0.06);
    seg('shin' + n, sh.p, sh.p.clone().lerp(sh.e, 0.72), 0.061, 0.056, 'shin', 0.04);
    seg('shin' + n, sh.p.clone().lerp(sh.e, 0.70), sh.e, 0.061, 0.068, 'boot', 0.02);   // boot cuff
    seg('foot' + n, loc('foot' + n, 0, -0.045, 0.07), loc('foot' + n, 0, -0.065, -0.17), 0.058, 0.05, 'boot', 0.03);
    seg('foot' + n, loc('foot' + n, 0, -0.02, 0.03), loc('foot' + n, 0, -0.05, -0.04), 0.066, 0.06, 'boot', 0.04);
    seg('upper' + n, up.p, up.e, 0.060, 0.045, 'arm', 0.05);
    seg('fore' + n, fo.p, fo.e.clone().lerp(fo.p, 0.12), 0.046, 0.034, 'arm', 0.03);
    seg('fore' + n, fo.e.clone().lerp(fo.p, 0.18), fo.e, 0.042, 0.05, 'glove', 0.015);
  }
  const field = (x, y, z) => { let d = 9; for (const s of S) { const q = s.f(x, y, z); d = d > 8 ? q : smin(d, q, s.k); } return d; };

  // Naive surface nets on the distance field
  const bb = new THREE.Box3(); for (const b of BONES) { bb.expandByPoint(P[b].p); bb.expandByPoint(P[b].e); } bb.expandByScalar(0.24);
  const n = ['x', 'y', 'z'].map((k) => Math.ceil((bb.max[k] - bb.min[k]) / H)), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz);
  // Coarse skip: sample every 4th cell and leave clearly empty blocks alone
  const B = 4;
  val.fill(1);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = field(bb.min.x + (i + B / 2) * H, bb.min.y + (j + B / 2) * H, bb.min.z + (k + B / 2) * H);
    if (Math.abs(c) > B * H * 1.3) { if (c < 0) for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) val[(c2 * ny + b) * nx + a] = -1; continue; }
    for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) val[(c2 * ny + b) * nx + a] = field(bb.min.x + a * H, bb.min.y + b * H, bb.min.z + c2 * H);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; const v = [];
    for (let c = 0; c < 8; c++) { const q = val[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(q); if (q < 0) mask |= 1 << c; }
    if (!mask || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (let a = 0; a < 8; a++) for (const ax of [1, 2, 4]) { if (a & ax) continue; const b = a | ax; if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (ax === 1 ? t : 0); sy += ((a >> 1) & 1) + (ax === 2 ? t : 0); sz += (a >> 2) + (ax === 4 ? t : 0); cnt++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(bb.min.x + (i + sx / cnt) * H, bb.min.y + (j + sy / cnt) * H, bb.min.z + (k + sz / cnt) * H);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[at(i, j, k)] < 0;
    if (s !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), zone = new Array(N), bib = new Float32Array(N * 3), info = [];
  const chestInv = P.chest.q.clone().invert(), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], e = 0.004;
    v.set(field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)).normalize(); v.toArray(nor, i * 3);
    const w = new Float32Array(BONES.length); let best = 9, bz = '';
    for (const s of S) { const d = s.f(x, y, z); if (d < best) { best = d; bz = s.zone; info[i] = s; } }
    for (const s of S) { const d = Math.max(0, s.f(x, y, z) - best); w[s.bone] = Math.max(w[s.bone], Math.exp(-((d / 0.03) ** 2))); }
    const o = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); const tot = o.reduce((q, k) => q + w[k], 0);
    o.forEach((b, k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w[b] / tot; });
    zone[i] = bz;
    v.set(x, y, z).sub(P.chest.p).applyQuaternion(chestInv);
    const on = bz !== 'arm' && bz !== 'glove' && bz !== 'neck';
    bib[i * 3] = v.x / 0.36 + 0.5; bib[i * 3 + 1] = (v.y + 0.17) / 0.38; const nz = nor[i * 3 + 2]; if (nz < 0) bib[i * 3] = 1 - bib[i * 3]; // readable from the front and from behind
    bib[i * 3 + 2] = on && Math.abs(nz) > 0.2 ? 1 : 0;
  }
  const inv = BONES.map((b) => new THREE.Matrix4().compose(P[b].p, P[b].q, new THREE.Vector3(1, 1, 1)).invert());
  return (cached = { pos: new Float32Array(pos), nor, si, sw, zone, bib, idx, inv, P });
}

/** Team kits: colours only, no real sponsors. */
export const KITS = {
  red: { main: 0xc4101f, alt: 0xf4f6f8, dark: 0x5e0812, boot: 0xf2f4f6, glove: 0x15171b, helmet: 0xc4101f, stripe: 0xf4f6f8 },
  blue: { main: 0x1557b8, alt: 0xf1f4f8, dark: 0x0a2350, boot: 0x15181d, glove: 0x15171b, helmet: 0xf2f4f6, stripe: 0x1557b8 },
  black: { main: 0x20242c, alt: 0xf0b000, dark: 0x0f1115, boot: 0xf0b000, glove: 0x15171b, helmet: 0x20242c, stripe: 0xf0b000 },
  green: { main: 0x0f8a6a, alt: 0xf2f6f4, dark: 0x07382d, boot: 0xe9edf0, glove: 0x15171b, helmet: 0xf2f6f4, stripe: 0x0f8a6a },
};

function skiGeometry(hex) {
  const L = 2.16, back = 0.98, parts = [], n = 26, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = back - t * L, w = (0.034 + 0.0125 * Math.pow(Math.abs(t - 0.46) / 0.54, 1.8)) * (t > 0.965 ? Math.sqrt(Math.max(0.03, 1 - ((t - 0.965) / 0.036) ** 2)) : 1);
    const y = 0.17 * Math.pow(Math.max(0, (t - 0.86) / 0.14), 2) + 0.015 * Math.pow(Math.max(0, (0.03 - t) / 0.03), 2), h = 0.006 + 0.014 * (1 - Math.pow(Math.abs(t - 0.46) / 0.56, 2));
    pos.push(-w, y, z, w, y, z, -w * 0.9, y + h, z, w * 0.9, y + h, z);
    if (i) { const a = i * 4 - 4, b = i * 4; for (const [p, q] of [[2, 3], [3, 1], [1, 0], [0, 2]]) idx.push(a + p, a + q, b + p, b + p, a + q, b + q); }
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); paint(g, hex);
  const c = new THREE.Color(), pa = g.attributes.position, ca = g.attributes.color, na = g.attributes.normal;
  for (let i = 0; i < pa.count; i++) { const z = pa.getZ(i); if (na.getY(i) < -0.3) c.set(0x111318); else if (z < -0.45 && z > -0.75 || z > 0.55 && z < 0.85) c.set(0xf5f7f9); else c.set(hex); ca.setXYZ(i, c.r, c.g, c.b); }
  const bx = (w, h, d, y, z, col) => parts.push(paint(new THREE.BoxGeometry(w, h, d).translate(0, y, z).toNonIndexed(), col));
  bx(0.062, 0.022, 0.56, 0.028, 0.02, 0x22262c); bx(0.066, 0.05, 0.09, 0.052, -0.17, 0xd7dce1); bx(0.066, 0.062, 0.10, 0.058, 0.20, 0xd7dce1); bx(0.05, 0.03, 0.06, 0.09, 0.225, 0xc4101f);
  return mergeGeometries([g, ...parts]);
}

export class SkierBody {
  constructor(kit = KITS.red, { bib = 7, skiColor = 0xf4c20d, ghost = false, bibText = "" } = {}) {
    const S = skin(), g = new THREE.BufferGeometry(), N = S.zone.length, col = new Float32Array(N * 3), c = new THREE.Color(), v = new THREE.Vector3();
    const inv = (b) => S.inv[BONES.indexOf(b)];
    for (let i = 0; i < N; i++) {
      v.fromArray(S.pos, i * 3); const z = S.zone[i], x = v.x; let hex = kit.main;
      const sd = x < 0 ? 'L' : 'R';
      if (z === 'thigh' || z === 'shin' || z === 'hip') {
        const q = v.clone().applyMatrix4(inv((z === 'shin' ? 'shin' : 'thigh') + sd)), out = Math.sign(x) * q.x; // outer side of the leg
        hex = kit.dark; if (z !== 'hip' || Math.abs(x) > 0.1) { if (out > 0.034) hex = kit.main; if (out > 0.034 && out < 0.047 && z === 'thigh') hex = kit.alt; }
      } else if (z === 'arm') { const q = v.clone().applyMatrix4(inv('upper' + sd)); hex = q.y > 0.1 && q.y < 0.16 ? kit.dark : q.y > 0.16 ? kit.alt : kit.main; }
      else if (z === 'glove') hex = kit.glove; else if (z === 'boot') hex = kit.boot; else if (z === 'neck') hex = kit.dark;
      c.set(hex).toArray(col, i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(S.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(S.sw, 4)); g.setAttribute('aBib', new THREE.BufferAttribute(S.bib, 3)); g.setIndex(S.idx);
    this.root = new THREE.Group();
    this.bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; this.root.add(b); return b; });
    const mk = (o) => { const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, ...o }); return m; };
    const suit = mk({ roughness: 0.42, vertexColors: false }), hard = mk({ roughness: 0.28 });
    const bt = canvasTexture(256, 256, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#c4101f'; x.fillRect(0, 0, 256, 40); x.fillRect(0, 222, 256, 34); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 30px Arial'; x.fillText(bibText, 128, 31, 240); x.fillStyle = '#111'; x.font = '900 150px "Arial Narrow",Arial'; x.fillText(String(bib), 128, 190); });
    const ab = attribute('aBib', 'vec3');
    const inside = ab.z.smoothstep(0.35, 0.65).mul(ab.y.smoothstep(0.0, 0.015)).mul(ab.y.smoothstep(0.985, 1.0).oneMinus());
    suit.colorNode = mix(attribute('color', 'vec3'), texture(bt, ab.xy.clamp(0.01, 0.99)).rgb, inside);
    const parts = [];
    this.skinned = new THREE.SkinnedMesh(g, suit); this.skinned.frustumCulled = false;
    this.skinned.bind(new THREE.Skeleton(this.bones, S.inv), new THREE.Matrix4()); this.root.add(this.skinned); parts.push(this.skinned);

    // Helmet, goggles, chin
    const sph = (r, sx, sy, sz, x, y, z, hex, a = []) => paint(new THREE.SphereGeometry(r, ...(a.length ? a : [28, 18])).scale(sx, sy, sz).toNonIndexed().translate(x, y, z), hex);
    const head = [sph(0.135, 0.93, 1.0, 1.12, 0, 0.13, 0.012, kit.helmet), sph(0.098, 0.92, 1, 0.98, 0, 0.055, -0.028, 0xd9a583), sph(0.05, 0.9, 0.7, 0.6, 0, 0.0, -0.095, 0xd9a583)];
    const st = new THREE.TorusGeometry(0.139, 0.012, 6, 40).rotateX(Math.PI / 2).scale(0.945, 1.5, 1.13).translate(0, 0.115, 0.01).toNonIndexed(); head.push(paint(st, 0x17191d));
    const rs = new THREE.TorusGeometry(0.1365, 0.008, 6, 40, Math.PI).rotateY(Math.PI / 2).scale(1, 1.0, 1.12).translate(0, 0.13, 0.012).toNonIndexed(); head.push(paint(rs, kit.stripe));
    const hm = new THREE.Mesh(mergeGeometries(head), hard); this.bones[BONES.indexOf('head')].add(hm); parts.push(hm);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.128, 24, 12, Math.PI + 0.55, Math.PI - 1.1, 1.2, 0.72).scale(0.9, 0.98, 1.14).translate(0, 0.118, -0.012), new THREE.MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0.85, side: THREE.DoubleSide }));
    const fr = float(1).sub(dot(normalView, positionViewDirection).abs()); lens.material.colorNode = mix(vec3(0.75, 0.22, 0.03), vec3(0.1, 0.25, 0.75), fr); lens.material.emissiveNode = mix(vec3(0.22, 0.05, 0.0), vec3(0.02, 0.05, 0.2), fr);
    hm.add(lens); parts.push(lens); this.head = hm;

    // Skis and curved downhill poles
    const sg = skiGeometry(skiColor), curve = new THREE.CatmullRomCurve3([[0, 0, -0.07], [0, 0, 0.08], [0.012, 0.008, 0.3], [0.05, 0.03, 0.55], [0.07, 0.03, 0.8], [0.06, 0, 1.08]].map((p) => new THREE.Vector3(...p)));
    const pg = mergeGeometries([paint(new THREE.TubeGeometry(curve, 22, 0.008, 6).toNonIndexed(), 0xd4dae0), paint(new THREE.CylinderGeometry(0.018, 0.018, 0.15, 8).rotateX(Math.PI / 2).toNonIndexed(), 0x14161a), paint(new THREE.ConeGeometry(0.035, 0.05, 10).rotateX(-Math.PI / 2).translate(0.06, 0, 1.03).toNonIndexed(), kit.main)]);
    this.skis = [0, 1].map(() => { const m = new THREE.Mesh(sg, hard); this.root.add(m); parts.push(m); return m; });
    this.poles = [-1, 1].map((s) => { const m = new THREE.Mesh(pg, hard); m.scale.x = s; this.root.add(m); parts.push(m); return m; });
    if (s1Negative) hard.side = THREE.DoubleSide;
    for (const m of parts) { m.castShadow = !ghost; m.receiveShadow = !ghost; }
    if (ghost) for (const m of [suit, hard, lens.material]) { m.transparent = true; m.vertexColors = false; m.opacityNode = this.opacity = this.opacity || uniform(0.42); m.colorNode = m === lens.material ? vec3(0.4, 0.8, 1) : mix(attribute('color', 'vec3'), vec3(0.35, 0.75, 1), 0.72); m.depthWrite = true; }
    this.parts = parts;
  }
  apply(r) {
    BONES.forEach((n, i) => { const b = this.bones[i]; b.position.copy(r[n].p); b.quaternion.copy(r[n].q); });
    r.skis.forEach((s, i) => { this.skis[i].position.copy(s.p); this.skis[i].quaternion.copy(s.q); });
    r.hands.forEach((s, i) => { this.poles[i].position.copy(s.p); this.poles[i].quaternion.copy(s.q); });
  }
}
const s1Negative = true; // mirrored pole meshes need both faces
