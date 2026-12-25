// Everything people put on the mountain: gates, nets, banners, crowd, huts, the finish and the town.
import * as THREE from 'three/webgpu';
import { texture, uv, attribute, positionLocal, time, sin, vec3, vec2, instanceIndex, float, mix, step, hash } from 'three/tsl';
import { mergeGeometries, paint, box, roof } from '../core/geometry.js';
import { rng, lerp, clamp, smoothstep } from '../core/math.js';
import { netTexture, bannerAtlas, BANNERS, textSign } from './textures.js';

const O = new THREE.Object3D(), C = new THREE.Color();
const vcol = () => new THREE.MeshLambertNodeMaterial({ vertexColors: true });

export class Props {
  constructor(scene, course, quality) {
    this.scene = scene; this.c = course; this.w = course.def.world; this.r = rng(77); this.quality = quality;
    this.solid = vcol(); this.solid.side = THREE.DoubleSide;
    this.#gates(); this.#nets(); this.#banners(); this.#start(); this.#finish(); this.#huts(); if (this.w.town) this.#town(); if (this.w.gondola) this.#gondola(); this.#crowd();
    if (this.w.rocks) this.#rocks(); if (this.w.bridges) this.#bridges(); if (this.w.railway) this.#railway();
  }

  add(geo, mat, shadow = false) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; this.scene.add(m); return m; }

  // ---- Gates -------------------------------------------------------------
  #gates() {
    const c = this.c, pole = paint(new THREE.CylinderGeometry(0.018, 0.022, 1.9, 6).translate(0, 0.95, 0), 0xe0162b);
    const n = c.gates.length;
    const mP = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45 });
    this.poles = new THREE.InstancedMesh(pole, mP, n * 4);
    const cloth = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    cloth.colorNode = texture(textSign([this.w.gateText], { w: 256, h: 180, bg: '#d9101f', font: '900 italic' }), uv());
    const pg = new THREE.PlaneGeometry(0.76, 0.52, 6, 1).translate(0, 1.5, 0);
    cloth.positionNode = positionLocal.add(vec3(sin(time.mul(9).add(uv().x.mul(5)).add(float(instanceIndex))).mul(0.025).mul(uv().y.oneMinus()), 0, 0));
    this.flags = new THREE.InstancedMesh(pg, cloth, n * 2);
    this.poles.castShadow = this.flags.castShadow = true; this.poles.frustumCulled = this.flags.frustumCulled = false;
    this.gateState = [];
    c.gates.forEach((g, i) => { for (const side of [0, 1]) this.#placeGate(i, side, 0); });
    this.scene.add(this.poles, this.flags);
  }
  #placeGate(i, side, bend) {
    const g = this.c.gates[i], sg = side ? 1 : -1, inner = side ? g.right : g.left, k = i * 2 + side;
    for (let j = 0; j < 3; j++) {
      const d = inner + sg * (j === 2 ? 0.38 : j * 0.76), p = this.c.point(g.s, d);
      O.position.set(p.x, p.y - 0.03, p.z); O.rotation.set(-bend, -p.h, 0, 'YXZ'); O.scale.set(1, 1, 1); O.updateMatrix();
      if (j === 2) this.flags.setMatrixAt(k, O.matrix); else this.poles.setMatrixAt(k * 2 + j, O.matrix);
    }
    this.poles.instanceMatrix.needsUpdate = this.flags.instanceMatrix.needsUpdate = true;
  }
  hitGate(i, side) { this.gateState.push({ i, side, t: 0 }); }
  update(dt) {
    for (const g of this.gateState) { g.t += dt; this.#placeGate(g.i, g.side, g.t > 1.6 ? 0 : 1.35 * Math.exp(-g.t * 2.6) * Math.cos(g.t * 11)); }
    this.gateState = this.gateState.filter((g) => g.t <= 1.6);
  }

  // ---- Safety nets -------------------------------------------------------
  #nets() {
    const c = this.c, tex = netTexture(), mat = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
    const t = texture(tex, uv()); mat.colorNode = t.rgb.div(t.a.max(0.05)).min(1).mul(vec3(1, 0.55, 0.5)); mat.opacityNode = t.a.mul(0.9);
    // A solid red hem at the top and a white one at the snow, so nets still read at speed.
    const hem = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide, color: 0xd0202a });
    const posts = [];
    const tall = (s) => this.w.tallNets.some(([a, b]) => s > a && s < b);
    for (const side of [-1, 1]) for (let a = -30; a < c.s1 - 6; a += 120) {
      const pos = [], uvs = [], nor = [], idx = [], hp = [], hi = [], hn = []; let u = 0;
      for (let s = a, i = 0; s <= a + 120 && s <= c.s1 - 6; s += 4, i++) {
        const d = c.at(side < 0 ? 'wl' : 'wr', s) * side, p = c.point(s, d), H = tall(s) ? 3.1 : 1.9, sag = i % 2 ? 0.12 : 0;
        const nx = -Math.cos(p.h) * side, nz = -Math.sin(p.h) * side;
        pos.push(p.x, p.y - 0.15, p.z, p.x, p.y + H - sag, p.z); uvs.push(u, 0, u, H * 1.25); nor.push(nx * 0.6, 0.8, nz * 0.6, nx * 0.6, 0.8, nz * 0.6);
        hp.push(p.x, p.y + H - sag, p.z, p.x, p.y + H - sag + 0.13, p.z); hn.push(nx * 0.6, 0.8, nz * 0.6, nx * 0.6, 0.8, nz * 0.6);
        if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); hi.push(k - 2, k - 1, k, k, k - 1, k + 1); }
        if (i % 2 === 0) posts.push([p.x + -nx * 0.12, p.y, p.z + -nz * 0.12, H + 0.15]);
        u += 5;
      }
      const mk = (p, n, id, uvA) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (uvA) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2)); g.setIndex(id); return g; };
      const net = this.add(mk(pos, nor, idx, uvs), mat); net.renderOrder = 2; net.receiveShadow = false;
      this.add(mk(hp, hn, hi), hem);
    }
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 5).translate(0, 0.5, 0), new THREE.MeshLambertNodeMaterial({ color: 0xe8892b }), posts.length);
    posts.forEach((p, i) => { O.position.set(p[0], p[1] - 0.2, p[2]); O.rotation.set(0, 0, 0); O.scale.set(1, p[3], 1); O.updateMatrix(); pm.setMatrixAt(i, O.matrix); });
    pm.computeBoundingSphere(); this.scene.add(pm);
  }

  // ---- Banners -----------------------------------------------------------
  #banners() {
    const c = this.c, runs = this.w.boards;
    const pos = [], uvs = [], nor = [], idx = []; let n = 0, b = 0;
    for (const [a, e, side] of runs) for (let s = a; s < e; s += 6.6, b++) {
      const L = 6.2, HT = 0.95, row = (b * 5 + (b >> 3)) % BANNERS.length, k0 = n;
      for (let i = 0; i <= 2; i++) {
        const q = s + L * i / 2, w = c.at(side < 0 ? 'wl' : 'wr', q), p = c.point(q, (w - 0.35) * side);
        const nx = -Math.cos(p.h) * side, nz = -Math.sin(p.h) * side, u = side > 0 ? 1 - i / 2 : i / 2;
        const v1 = 1 - row / BANNERS.length, v0 = v1 - 1 / BANNERS.length;
        pos.push(p.x, p.y + 0.02, p.z, p.x, p.y + HT, p.z); uvs.push(u, v0 + 0.004, u, v1 - 0.004); nor.push(nx * 0.7, 0.7, nz * 0.7, nx * 0.7, 0.7, nz * 0.7);
        if (i) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
        n += 2;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
    this.bannerMat = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }); this.bannerMat.colorNode = texture(bannerAtlas(this.w.banners), uv());
    this.add(g, this.bannerMat);
  }

  /** Place a merged group of parts at course coordinates. */
  #at(parts, s, d, turn = 0, y = 0) {
    const p = this.c.point(s, d), g = mergeGeometries(parts); g.rotateY(-p.h + turn); g.translate(p.x, p.y + y, p.z);
    return this.add(g, this.solid, true);
  }
  #sign(tex, w, h, s, d, y, turn = 0, off = 0) {
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }); m.colorNode = texture(tex, uv()); m.emissiveNode = texture(tex, uv()).rgb.mul(0.12);
    const p = this.c.point(s, d), g = new THREE.PlaneGeometry(w, h); g.translate(0, 0, off); g.rotateY(-p.h + turn); g.translate(p.x, p.y + y, p.z); return this.add(g, m);
  }

  // ---- Start house -------------------------------------------------------
  #start() {
    const W = 0x7a4a26, D = 0x5a3519, S = 0xf4f8fc, parts = [];
    // Local frame: -z is downhill. The hut is open to the front.
    parts.push(box(0.25, 3.4, 8, -3.2, 1.7, 5.4, W), box(0.25, 3.4, 8, 3.2, 1.7, 5.4, W), box(6.4, 3.4, 0.25, 0, 1.7, 9.4, D), box(6.6, 0.3, 0.4, 0, 3.4, 1.5, D));
    parts.push(roof(8.2, 2.1, 9.6, 0, 3.35, 5.2, D), roof(8.5, 2.2, 9.8, 0, 3.62, 5.2, S));
    for (const x of [-3.2, 3.2]) parts.push(box(0.3, 3.4, 0.3, x, 1.7, 1.5, D));
    for (const x of [-0.75, 0.75]) parts.push(box(0.12, 1.1, 0.12, x, 0.55, -0.2, 0xd01122)); // gate posts
    for (let i = 0; i < 4; i++) parts.push(box(5.8, 0.1, 0.18, 0, 0.1, 2.5 + i * 1.8, D));
    this.#at(parts, 0, 0, 0, -0.05);
    this.#sign(textSign([this.w.startSign], { w: 1024, h: 160, bg: '#0b2a4a' }), 6.2, 0.95, -0.15, 0, 3.9, Math.PI, 0);
    this.wand = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.035, 0.035).translate(-0.36, 0, 0), new THREE.MeshLambertNodeMaterial({ color: 0xffd23f }));
    const p = this.c.point(0.2, 0.72); this.wand.position.set(p.x, p.y + 0.5, p.z); this.wandH = -p.h; this.wand.rotation.y = this.wandH; this.scene.add(this.wand);
  }
  setWand(open) { this.wand.rotation.y = this.wandH - open * 1.5; }

  // ---- Finish area -------------------------------------------------------
  #finish() {
    const L = this.c.length, wl = this.c.at('wl', L) - 1.5, wr = this.c.at('wr', L) - 1.5, half = Math.min(wl, wr);
    const parts = [];
    for (const x of [-half, half]) for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) parts.push(box(0.16, 10, 0.16, x + a, 4.6, b, 0x9aa3ad));
    parts.push(box(half * 2 + 1.4, 0.16, 0.16, 0, 9.5, -0.6, 0x9aa3ad), box(half * 2 + 1.4, 0.16, 0.16, 0, 6.9, -0.6, 0x9aa3ad));
    this.#at(parts, L, 0);
    const sign = textSign(['ZIEL · FINISH'], { w: 2048, h: 200, bg: '#c8102e' });
    this.#sign(sign, half * 2, 2.4, L - 0.5, 0, 8.2, 0);
    // Grandstands, facing the course
    for (const side of [-1, 1]) for (const s of this.w.stands) {
      const g = []; for (let i = 0; i < 9; i++) g.push(box(1.15, 0.7 + i * 0.62, 46, (i * 1.1 + 0.6) * side, (0.7 + i * 0.62) / 2, 0, i % 2 ? 0x8d97a3 : 0xa9b2bc));
      g.push(box(0.2, 7.6, 46, 10.6 * side, 3.8, 0, 0x26425f));
      this.#at(g, s, side * (this.c.at(side < 0 ? 'wl' : 'wr', s) + 2.2), 0, -0.5);
    }
    // Leader-board wall at the end of the run-out
    const e = this.c.s1 - 12;
    this.#at([box(30, 1.2, 0.5, 0, 0.6, 0, 0xffffff), box(12, 7, 0.6, 0, 4.7, 0, 0x101820)], e, 0);
    this.#sign(textSign(this.w.finishSign, { w: 1024, h: 560, bg: '#0b2a4a' }), 11.4, 6.4, e - 0.5, 0, 4.7);
    for (const [x, col] of [[-22, 0xf6f8fa], [-31, 0xc8102e], [22, 0xf6f8fa], [31, 0xc8102e]]) this.#at([box(7, 3, 7, 0, 1.5, 0, 0xf1f4f7), roof(7.6, 2.4, 7.6, 0, 3, 0, col)], e - 4, x);
    // National flags along the finish
    const fg = new THREE.PlaneGeometry(1.5, 1, 6, 1).translate(0.75, 0, 0), m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const red = vec3(0.72, 0.02, 0.05), white = vec3(0.95);
    if (this.w.flag === 'SUI') { const q = uv().sub(0.5).mul(vec2(1.5, 1)).abs(), bar = (a, b) => step(q.x, a).mul(step(q.y, b)); m.colorNode = mix(red, white, bar(0.1, 0.31).max(bar(0.31, 0.1))); }
    else m.colorNode = mix(red, white, step(0.333, uv().y).mul(step(uv().y, 0.667)));
    m.positionNode = positionLocal.add(vec3(0, sin(time.mul(5).sub(uv().x.mul(6)).add(float(instanceIndex))).mul(0.12).mul(uv().x), 0));
    const list = []; for (let s = this.w.flags[0]; s < this.w.flags[1]; s += 12) for (const sd of [-1, 1]) list.push([s, (this.c.at(sd < 0 ? 'wl' : 'wr', s) + 1) * sd]);
    const fl = new THREE.InstancedMesh(fg, m, list.length), po = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.05, 7, 5).translate(0, 3.5, 0), new THREE.MeshLambertNodeMaterial({ color: 0xdfe5ea }), list.length);
    list.forEach(([s, d], i) => { const p = this.c.point(s, d); O.position.set(p.x, p.y, p.z); O.rotation.set(0, -p.h + 0.4, 0); O.scale.set(1, 1, 1); O.updateMatrix(); po.setMatrixAt(i, O.matrix); O.position.y += 6.4; O.updateMatrix(); fl.setMatrixAt(i, O.matrix); });
    fl.computeBoundingSphere(); po.computeBoundingSphere(); this.scene.add(fl, po);
  }

  #house(w, h, d, wall = 0xefe7da, wood = 0x6b4226) {
    return [box(w, h * 0.55, d, 0, h * 0.27, 0, wall), box(w * 1.01, h * 0.45, d * 1.01, 0, h * 0.77, 0, wood), roof(w * 1.35, w * 0.32, d * 1.25, 0, h, 0, 0x4a2f1c), roof(w * 1.38, w * 0.33, d * 1.27, 0, h + 0.25, 0, 0xf2f6fb),
      box(w * 1.08, 0.18, 0.9, 0, h * 0.55, d * 0.53, 0x55351f), ...[-0.3, 0, 0.3].flatMap((x) => [box(w * 0.12, h * 0.17, 0.1, x * w, h * 0.3, d * 0.505, 0x2b3a48), box(w * 0.12, h * 0.17, 0.1, x * w, h * 0.78, d * 0.512, 0xffd890)])];
  }
  #huts() {
    const c = this.c, put = (s, d, w, h, l, turn) => this.#at(this.#house(w, h, l), s, d, turn, -0.4);
    for (const h of this.w.huts) put(...h);
    // Camera towers
    for (const [s, d] of this.w.cameraTowers) {
      const g = []; for (const x of [-1, 1]) for (const z of [-1, 1]) g.push(box(0.1, 5.4, 0.1, x, 2.4, z, 0xaeb6bf));
      g.push(box(2.4, 0.12, 2.4, 0, 4.4, 0, 0x7d8791), box(2.4, 0.8, 0.06, 0, 4.9, 1.1, 0xc8102e), box(0.5, 0.45, 0.9, 0, 5.6, 0, 0x15181c), box(0.42, 1.2, 0.35, 0.6, 5.1, 0.3, 0x24507a));
      this.#at(g, s, d, d > 0 ? 1.2 : -1.2);
    }
  }

  // ---- The town below ----------------------------------------------------
  #town() {
    const c = this.c, r = this.r, parts = [], e = c.point(c.length, 0), h = e.h, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const walls = this.w.town.walls, n = this.quality.houses;
    const q = {};
    for (let i = 0, made = 0; made < n && i < n * 6; i++) {
      const a = 215 + Math.pow(r(), 0.9) * 460, b = (r() + r() - 1) * 640, x = e.x + fx * a + rx * b, z = e.z + fz * a + rz * b;
      if (Math.abs(b) < 34 && a < 260) continue;
      if (x < c.grid.x0 + 40 || z < c.grid.z0 + 40 || x > c.grid.x0 + (c.grid.nx - 6) * 8 || z > c.grid.z0 + (c.grid.nz - 6) * 8) continue;
      const w = 9 + r() * 8, g = mergeGeometries(this.#house(w, 6 + r() * 5, 11 + r() * 9, walls[(r() * walls.length) | 0], r() < 0.5 ? 0x6b4226 : walls[(r() * walls.length) | 0]).slice(0, r() < 0.3 ? 11 : 11));
      g.rotateY(Math.round(r() * 4) * Math.PI / 2 + (r() - 0.5) * 0.5 - h); g.translate(x, c.height(x, z) - 0.8, z); parts.push(g); made++;
    }
    const church = (a, b, H, dome) => {
      const x = e.x + fx * a + rx * b, z = e.z + fz * a + rz * b, y = c.height(x, z) - 1;
      const g = [box(12, 11, 26, 0, 5.5, 10, 0xf7f1e4), roof(14, 9, 28, 0, 11, 10, 0x6a3a2c), roof(14.3, 9.2, 28.2, 0, 11.3, 10, 0xe9eff6), box(7, H, 7, 0, H / 2, -7, 0xf7f1e4)];
      const sp = new THREE.ConeGeometry(dome ? 4.6 : 5, dome ? 9 : 19, 8).translate(0, H + (dome ? 4.5 : 9.5), -7); g.push(paint(sp.toNonIndexed(), dome ? 0x3f6b5c : 0x5a2f28));
      const m = mergeGeometries(g); m.rotateY(-h + 0.5); m.translate(x, y, z); parts.push(m);
    };
    for (const q of this.w.town.churches) church(...q);
    if (parts.length) this.add(mergeGeometries(parts), this.solid);
  }

  // ---- Cable car -------------------------------------------------------
  #gondola() {
    const c = this.c, a = c.point(...this.w.gondola.from), b = c.point(...this.w.gondola.to);
    const A = new THREE.Vector3(a.x, a.y + 14, a.z), B = new THREE.Vector3(b.x, b.y + 12, b.z), N = 16, parts = [], line = [];
    const at = (t) => { const p = A.clone().lerp(B, t); const g = c.height(p.x, p.z) + 13; return Math.max(g, p.y * 0.35 + g * 0.65); };
    const pts = []; for (let i = 0; i <= N; i++) { const p = A.clone().lerp(B, i / N); p.y = at(i / N); pts.push(p); }
    const ang = Math.atan2(B.x - A.x, B.z - A.z);
    pts.forEach((p, i) => { if (!i || i === N) return; const g = c.height(p.x, p.z) - 1, h = p.y - g; const t = mergeGeometries([paint(new THREE.CylinderGeometry(0.35, 0.6, h, 7).toNonIndexed().translate(0, h / 2, 0), 0x8f9aa5), box(7, 0.4, 0.5, 0, h, 0, 0x8f9aa5)]); t.rotateY(ang); t.translate(p.x, g, p.z); parts.push(t); });
    this.add(mergeGeometries(parts), this.solid);
    const curve = this.lift = new THREE.CatmullRomCurve3(pts); this.liftSide = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang)).multiplyScalar(3);
    for (const s of [-1, 1]) { const l = curve.getPoints(80).map((p) => p.addScaledVector(this.liftSide, s)); this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(l), new THREE.LineBasicNodeMaterial({ color: 0x30363c }))); }
    const cab = mergeGeometries([box(1.9, 1.9, 2.3, 0, -3, 0, 0xc8102e), box(1.94, 0.8, 2.34, 0, -2.7, 0, 0x1d2a36), box(0.1, 2.1, 0.1, 0, -1, 0, 0x5a636c), box(1.7, 0.15, 2.1, 0, -1.98, 0, 0xf3f7fb)]); cab.rotateY(ang);
    this.cabs = new THREE.InstancedMesh(cab, this.solid, 40); this.cabs.frustumCulled = false; this.scene.add(this.cabs); this.moveLift(0);
  }
  // ---- Rocks beside the piste --------------------------------------------
  #rocks() {
    const c = this.c, r = rng(12), parts = [], n = new THREE.Vector3();
    const noise = (x, y, z) => Math.sin(x * 2.1 + y * 1.3) * Math.cos(z * 1.9 - y * 2.2) * 0.5 + Math.sin(x * 4.7 - z * 3.9 + y * 5.1) * 0.25;
    for (const [s, off, side, size] of this.w.rocks) {
      const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, o = r() * 50, sx = 0.75 + r() * 0.4, sy = 0.8 + r() * 0.45, sz = 0.8 + r() * 0.6;
      for (let i = 0; i < p.count; i++) {
        n.fromBufferAttribute(p, i); const k = 0.86 + 0.3 * noise(n.x + o, n.y * 1.6 + o, n.z);
        // Steps in the height give the layered look of limestone.
        p.setXYZ(i, n.x * k * sx, (n.y * k + 0.035 * Math.sin(n.y * 23 + o)) * sy, n.z * k * sz);
      }
      g.rotateY(r() * 6.28); g.scale(size * 0.62, size * 0.62, size * 0.62); g.computeVertexNormals();
      const col = new Float32Array(p.count * 3), q = g.attributes.normal;
      for (let i = 0; i < p.count; i += 3) {
        const up = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3; C.set(up > 0.55 ? 0xf1f5fa : 0xa39c92);
        if (up <= 0.55) C.multiplyScalar(0.72 + 0.5 * Math.abs(noise(p.getX(i) + o, p.getY(i) * 3, p.getZ(i))) + r() * 0.12);
        for (let j = 0; j < 3; j++) C.toArray(col, (i + j) * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const w = c.at(side < 0 ? 'wl' : 'wr', s), e = c.point(s, (w + off + size * 0.52) * side); g.translate(e.x, e.y + size * 0.18, e.z); parts.push(g);
    }
    this.add(mergeGeometries(parts), this.solid, true);
  }

  // ---- Bridges: timber rails and stone abutments along the nets ----------
  #bridges() {
    for (const [a, b] of this.w.bridges) for (const side of [-1, 1]) for (let s = a; s < b; s += 2) {
      const d = side * (this.c.at(side < 0 ? 'wl' : 'wr', s) + 0.35);
      this.#at([box(0.18, 1.5, 0.18, 0, 0.6, -0.9, 0x5a3519), box(0.1, 0.16, 2.2, 0, 1.15, 0, 0x8a5a35), box(0.1, 0.16, 2.2, 0, 0.65, 0, 0x8a5a35), box(0.8, 6, 2.2, 0.35 * side, -3.1, 0, 0x8b8780), box(0.95, 0.25, 2.2, 0.35 * side, 0, 0, 0xf1f5fa)], s + 1, d);
    }
  }

  // ---- Cog railway, crossing above the piste -----------------------------
  #railway() {
    const c = this.c, { s, reach } = this.w.railway, e = c.point(s, 0), ax = Math.cos(e.h), az = Math.sin(e.h);
    const half = Math.max(c.at('wl', s), c.at('wr', s)) + 0.4, top = e.y + 7.1, N = Math.round(reach / 6), pts = [];
    // The line is level over the piste and then follows the hillside with a gentle gradient.
    for (const dir of [-1, 1]) {
      let y = top; const l = [];
      for (let i = 1; i <= N; i++) { const d = i * 6, x = e.x + ax * d * dir, z = e.z + az * d * dir, g = c.height(x, z) + 1.3; if (d > 24) y += clamp(g - y, -1.1, 1.1); l.push(new THREE.Vector3(x, y, z)); }
      if (dir < 0) pts.push(...l.reverse(), new THREE.Vector3(e.x, top, e.z)); else pts.push(...l);
    }
    const parts = [], stone = 0x8b8780;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], m = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b) + 0.15, pitch = Math.asin((b.y - a.y) / a.distanceTo(b));
      const over = Math.abs(i - 0.5 - N) * 6 < half + 5.5, h = over ? 1.1 : Math.max(1.1, m.y - c.height(m.x, m.z) + 2.5);
      const g = [box(len, h, 4.2, 0, -h / 2 - 0.12, 0, stone), box(len, 0.14, 3.6, 0, -0.07, 0, 0xe4eaf1), box(len, 0.12, 0.09, 0, 0.06, -0.5, 0x4a4038), box(len, 0.12, 0.09, 0, 0.06, 0.5, 0x4a4038), box(len, 0.1, 0.12, 0, 0.05, 0, 0x5b5048)];
      if (over) for (const z of [-1.95, 1.95]) g.push(box(len, 0.08, 0.08, 0, 1.0, z, 0x2f5d43), box(0.08, 1.05, 0.08, 0, 0.5, z, 0x2f5d43));
      const w = mergeGeometries(g); w.rotateZ(pitch); w.rotateY(-Math.atan2(b.z - a.z, b.x - a.x)); w.translate(m.x, m.y, m.z); parts.push(w);
    }
    this.add(mergeGeometries(parts), this.solid, true);
    // Side walls of the underpass
    for (const side of [-1, 1]) this.#at([box(1.2, 8.6, 7.4, side * 0.6, 2.4, 0, stone), box(5, 8.0, 0.8, side * 3.6, 2.1, 3.3, stone), box(5, 8.0, 0.8, side * 3.6, 2.1, -3.3, stone)], s, side * half);
    this.#sign(textSign(['WASSERSTATION'], { w: 1024, h: 110, bg: '#1d3b2c' }), 6.4, 0.7, s, 0, 6.35, 0, 2.2);

    this.track = new THREE.CatmullRomCurve3(pts); this.trackLen = this.track.getLength();
    const green = 0x1f5a3c, cream = 0xe8c75a, dark = 0x16222b, L = 13.5;
    const car = [box(L, 1.15, 2.5, 0, 1.25, 0, green), box(L, 1.15, 2.5, 0, 2.4, 0, cream), box(L * 0.99, 0.35, 2.3, 0, 3.1, 0, 0xc9d2da), box(L * 0.97, 0.12, 2.35, 0, 3.32, 0, 0xf3f7fb), box(L * 0.9, 0.5, 1.9, 0, 0.45, 0, 0x22272c)];
    for (let i = -4; i <= 4; i++) car.push(box(1.05, 0.72, 2.54, i * 1.42, 2.42, 0, dark));
    this.cars = [0, 1, 2].map(() => this.add(mergeGeometries(car.map((g) => g.clone())), this.solid, true)); this.moveLift(0);
  }

  /** The train goes up and down the line and waits a while at both ends. */
  #moveTrain(t) {
    const L = this.trackLen, run = L - 46, T = run / 6, k = (t % (2 * T + 16)), f = k < T ? k / T : k < T + 8 ? 1 : k < 2 * T + 8 ? 1 - (k - T - 8) / T : 0;
    this.cars.forEach((m, i) => { const u = (8 + f * run + i * 14.4) / L, p = this.track.getPointAt(u), d = this.track.getTangentAt(u); m.position.copy(p); m.rotation.set(0, -Math.atan2(d.z, d.x), Math.asin(d.y), 'YXZ'); });
  }

  moveLift(t) {
    if (this.cars) this.#moveTrain(t);
    if (!this.cabs) return;
    const n = this.cabs.count, v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const up = i % 2, f = ((i / n + t * 0.0016) % 1); this.lift.getPointAt(up ? f : 1 - f, v); v.addScaledVector(this.liftSide, up ? 1 : -1); O.position.copy(v); O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); O.updateMatrix(); this.cabs.setMatrixAt(i, O.matrix); }
    this.cabs.instanceMatrix.needsUpdate = true;
  }

  // ---- Spectators --------------------------------------------------------
  #crowd() {
    const c = this.c, r = this.r, list = [];
    const row = (s0, s1, side, depth, n, base = 2) => { for (let i = 0; i < n; i++) { const s = s0 + r() * (s1 - s0), d = (c.at(side < 0 ? 'wl' : 'wr', s) + base + Math.pow(r(), 1.5) * depth) * side, p = c.point(s, d); list.push([p.x, p.y, p.z, p.h + side * Math.PI / 2, s]); } };
    const k = this.quality.crowd;
    for (const [a, b, side, depth, n] of this.w.crowd) row(a, b, side, depth, n * k);
    for (const side of [-1, 1]) for (const s of this.w.stands) for (let i = 0; i < 9; i++) for (let q = 0; q < 58 * Math.min(1.2, k); q++) {
      if (r() < 0.12) continue;
      const z = (r() - 0.5) * 44, p = c.point(s, side * (c.at(side < 0 ? 'wl' : 'wr', s) + 2.2)), a = p.h, dx = (i * 1.1 + 0.6) * side;
      list.push([p.x + Math.cos(a) * dx - Math.sin(a) * z, p.y - 0.5 + 0.7 + i * 0.62, p.z + Math.sin(a) * dx + Math.cos(a) * z, a + side * Math.PI / 2, s]);
    }
    const part = (g, code) => { const n = g.attributes.position.count; g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(code), 1)); g.deleteAttribute('uv'); return g; };
    const geo = mergeGeometries([part(new THREE.CylinderGeometry(0.2, 0.25, 0.72, 6).translate(0, 1.12, 0), 0), part(new THREE.BoxGeometry(0.34, 0.8, 0.22).translate(0, 0.4, 0), 1), part(new THREE.IcosahedronGeometry(0.145, 1).translate(0, 1.62, 0), 2), part(new THREE.SphereGeometry(0.165, 7, 3, 0, 6.3, 0, 1.45).translate(0, 1.67, 0), 3),
      part(new THREE.BoxGeometry(0.1, 0.6, 0.1).rotateZ(0.45).translate(-0.36, 1.55, 0), 4), part(new THREE.BoxGeometry(0.1, 0.6, 0.1).rotateZ(-0.45).translate(0.36, 1.55, 0), 4)]);
    const m = new THREE.MeshLambertNodeMaterial(), pt = attribute('part', 'float'), id = float(instanceIndex), h1 = hash(id), h2 = hash(id.add(911));
    const hat = mix(vec3(0.75, 0.03, 0.06), vec3(0.9), step(0.5, h2)), jacket = attribute('aJacket', 'vec3');
    m.colorNode = mix(mix(mix(mix(jacket, vec3(0.05, 0.06, 0.09), step(0.5, pt)), vec3(0.78, 0.52, 0.4), step(1.5, pt)), hat, step(2.5, pt)), jacket.mul(0.9), step(3.5, pt));
    const wave = step(0.45, h1).mul(sin(time.mul(float(6).add(h2.mul(5))).add(h1.mul(60))));
    m.positionNode = positionLocal.add(vec3(0, wave.abs().mul(0.13).add(step(3.5, pt).mul(mix(float(-0.62), wave.mul(0.12), step(0.62, h1)))), 0));
    const cols = [0xb01020, 0xd8dde3, 0x16324f, 0xe0a010, 0x1c1f26, 0x2d6b4f, 0xc85a1e, 0x2a5fa8, 0x7a2f5c, 0xb01020];
    // Split into stretches so that far-away spectators are skipped.
    const groups = new Map(); for (const p of list) { const g = Math.floor(p[4] / 160); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); }
    for (const l of groups.values()) {
      const g = geo.clone(), im = new THREE.InstancedMesh(g, m, l.length), jc = new Float32Array(l.length * 3);
      l.forEach((p, i) => { O.position.set(p[0], p[1], p[2]); O.rotation.set(0, -p[3] + (r() - 0.5) * 0.8, 0); const z = 0.9 + r() * 0.2; O.scale.set(z, z, z); O.updateMatrix(); im.setMatrixAt(i, O.matrix); C.set(cols[(r() * cols.length) | 0]).toArray(jc, i * 3); });
      g.setAttribute('aJacket', new THREE.InstancedBufferAttribute(jc, 3));
      im.computeBoundingSphere(); this.scene.add(im);
    }
    this.crowdCount = list.length;
  }
}
