// Snow: a finely modelled strip along the course, a coarse grid around it, one shared material.
import * as THREE from 'three/webgpu';
import { attribute, texture, vec2, vec3, float, mix, smoothstep, normalize, normalWorld, transformNormalToView, positionWorld, cameraPosition, fwidth, abs, dot, uniform, color, Fn, pow, max } from 'three/tsl';
import { RIBBON } from '../track/course.js';
import { lerp, smoothstep as ss } from '../core/math.js';

const W = 4096, H = 128, HALF = 60;

/** Baked light, dye and wear, addressed by course coordinates. */
export function bakeStrip(course, shadow, trees) {
  const data = new Uint8Array(W * H * 4), L = course.s1 - course.s0;
  const ao = new Float32Array(W * H).fill(1);
  for (const t of trees) {
    if (Math.abs(t.d) > 70) continue;
    const u = (t.s - course.s0) / L * W, v = (t.d + HALF) / (2 * HALF) * H;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = Math.round(v) + j, b = Math.round(u) + i; if (a < 0 || a >= H || b < 0 || b >= W) continue; ao[a * W + b] *= 1 - 0.3 * Math.max(0, 1 - Math.hypot(i, j) / 4.5); }
  }
  for (let i = 0; i < W; i++) {
    const s = course.s0 + (i + 0.5) / W * L;
    let lip = 0; for (const j of course.def.jumps) for (const o of [-14, -8, -2]) lip = Math.max(lip, 1 - ss(0.35, 0.95, Math.abs(s - j - o)));
    const fin = 1 - ss(0.5, 1.3, Math.abs(s - course.length));
    for (let j = 0; j < H; j++) {
      const d = ((j + 0.5) / H * 2 - 1) * HALF, k = (j * W + i) * 4, wl = course.at('wl', s), wr = course.at('wr', s);
      const inside = d > -wl + 1 && d < wr - 1;
      data[k] = 255 * shadow[j * W + i]; data[k + 1] = 255 * ao[j * W + i];
      data[k + 2] = inside && Math.abs(d) < 7 ? 255 * lip : 0;
      data[k + 3] = inside ? 255 * fin : 0;
    }
  }
  const t = new THREE.DataTexture(data, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function snowMaterial(detail, bake, course, strip) {
  const m = new THREE.MeshStandardNodeMaterial();
  const p = positionWorld.xz, dist = positionWorld.distance(cameraPosition);
  const near = smoothstep(6, 95, dist).oneMinus(), mid = smoothstep(60, 600, dist).oneMinus();
  const a = texture(detail, p.mul(0.31)), b = texture(detail, p.mul(0.043).add(0.37)), c = texture(detail, p.mul(0.0061));
  let slope = a.rg.sub(0.502).mul(near.mul(0.42)).add(b.rg.sub(0.502).mul(mid.mul(0.40)));
  let base = mix(vec3(0.83, 0.875, 0.93), vec3(0.94, 0.955, 0.97), b.b.mul(0.55).add(c.b.mul(0.45)));
  let rough = float(0.72);
  if (strip) {
    const sd = attribute('aSD', 'vec2'), info = attribute('aInfo', 'vec4'); // ice, gate shift, left net, right net
    const L = course.s1 - course.s0;
    const bk = texture(bake, vec2(sd.x.sub(course.s0).div(L), sd.y.add(HALF).div(2 * HALF)));
    const d = sd.y, ad = abs(d.sub(info.y));
    const inside = smoothstep(-1.5, 0.5, d.add(info.z)).mul(smoothstep(-1.5, 0.5, info.w.sub(d)));
    // Groomed cord outside the racing line, scraped hard snow on it.
    const g = texture(detail, vec2(d.mul(1.9), sd.x.mul(0.012)));
    const race = smoothstep(3.5, 8.5, ad).oneMinus().mul(inside);
    const wear = texture(detail, vec2(d.mul(0.16), sd.x.mul(0.0085)));
    slope = slope.mul(mix(float(1.25), float(0.55), race)).add(vec2(g.r.sub(0.502), 0).mul(inside).mul(near).mul(mix(0.55, 0.3, race)));
    const ice = info.x.mul(smoothstep(0.36, 0.62, wear.b.mul(0.7).add(b.b.mul(0.35)))).mul(inside);
    base = mix(base, vec3(0.80, 0.86, 0.92), race.mul(0.35).add(wear.r.sub(0.5).mul(race).mul(0.9)));
    base = mix(base, vec3(0.60, 0.735, 0.85), ice.mul(0.62));
    rough = mix(rough, float(0.30), ice.mul(0.8).add(race.mul(0.12)));
    // Blue dye: two guide lines and bars across the jump lips
    const w = max(fwidth(d).mul(0.75), 0.02);
    const lineA = abs(ad.sub(5.7)).sub(0.17).div(w).clamp(-1, 1).mul(-0.5).add(0.5);
    const dye = max(lineA.mul(smoothstep(0.02, 0.2, w).oneMinus().mul(0.5).add(0.5)), bk.b.mul(0.85)).mul(inside).mul(a.b.mul(0.7).add(0.45)).clamp(0, 1);
    base = mix(base, vec3(0.05, 0.20, 0.62), dye.mul(0.86));
    base = mix(base, vec3(0.75, 0.04, 0.05), bk.a.mul(0.9));
    base = base.mul(bk.g.mul(0.5).add(0.5));
    m.receivedShadowNode = Fn(([sh]) => sh.mul(bk.r));
  } else {
    const shade = attribute('aShade', 'float');
    base = base.mul(shade.mul(0.45).add(0.55));
    m.receivedShadowNode = Fn(([sh]) => sh.mul(shade));
  }
  // Glitter close to the camera
  const gl = texture(detail, p.mul(0.9)).a.mul(texture(detail, p.mul(0.53).add(positionWorld.sub(cameraPosition).xz.mul(0.002))).b);
  m.emissiveNode = vec3(1, 0.98, 0.94).mul(smoothstep(0.42, 0.62, gl)).mul(smoothstep(3, 26, dist).oneMinus()).mul(0.55);
  const n = normalize(normalWorld.sub(vec3(slope.x, 0, slope.y)));
  m.normalNode = transformNormalToView(n);
  m.colorNode = base; m.roughnessNode = rough; m.metalness = 0;
  return m;
}

export class Terrain {
  constructor(scene, course, detail, bake, trees) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.#strip(course, snowMaterial(detail, bake, course, true));
    this.#wide(course, snowMaterial(detail, bake, course, false), trees);
  }

  #strip(course, mat) {
    const cols = []; // denser in the middle, where the racing happens
    for (let i = -24; i <= 24; i++) { const t = i / 24; cols.push(Math.sign(t) * (0.42 * Math.abs(t) + 0.58 * Math.abs(t) ** 2.1)); }
    const nc = cols.length, rows = course.n, nrm = {}, gates = course.gates;
    const shift = (s) => { let i = gates.findIndex((g) => g.s > s); if (i < 0) return gates.at(-1).shift; if (!i) return gates[0].shift; const a = gates[i - 1], b = gates[i]; return lerp(a.shift, b.shift, ss(a.s, b.s, s)); };
    const all = { p: new Float32Array(rows * nc * 3), n: new Float32Array(rows * nc * 3), sd: new Float32Array(rows * nc * 2), f: new Float32Array(rows * nc * 4) };
    for (let r = 0; r < rows; r++) {
      const s = course.s0 + r * course.step, h = course.p.h[r], cx = course.p.x[r], cz = course.p.z[r], sf = shift(s);
      for (let c = 0; c < nc; c++) {
        const ext = cols[c] > 0 ? course.p.exr[r] : course.p.exl[r], d = cols[c] * Math.min(ext, RIBBON), k = r * nc + c;
        const x = cx + Math.cos(h) * d, z = cz + Math.sin(h) * d;
        all.p[k * 3] = x; all.p[k * 3 + 1] = course.height(x, z, s) - (Math.abs(cols[c]) === 1 ? 1.2 : 0); all.p[k * 3 + 2] = z;
        course.normal(x, z, s, 0.9, nrm); all.n[k * 3] = nrm.x; all.n[k * 3 + 1] = nrm.y; all.n[k * 3 + 2] = nrm.z;
        all.sd[k * 2] = s; all.sd[k * 2 + 1] = d;
        all.f[k * 4] = course.p.ice[r]; all.f[k * 4 + 1] = sf; all.f[k * 4 + 2] = course.p.wl[r]; all.f[k * 4 + 3] = course.p.wr[r];
      }
    }
    const CH = 64;
    for (let r0 = 0; r0 < rows - 1; r0 += CH) {
      const r1 = Math.min(rows - 1, r0 + CH), cnt = (r1 - r0 + 1) * nc, g = new THREE.BufferGeometry(), idx = [];
      const cut = (arr, n) => new THREE.BufferAttribute(arr.slice(r0 * nc * n, r0 * nc * n + cnt * n), n);
      g.setAttribute('position', cut(all.p, 3)); g.setAttribute('normal', cut(all.n, 3)); g.setAttribute('aSD', cut(all.sd, 2)); g.setAttribute('aInfo', cut(all.f, 4));
      for (let r = 0; r < r1 - r0; r++) for (let c = 0; c < nc - 1; c++) { const a = r * nc + c, b = a + nc; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.group.add(m);
    }
  }

  #wide(course, mat, trees) {
    const g = course.grid, { nx, nz, cell } = g;
    const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), sh = new Float32Array(nx * nz).fill(1), hide = new Uint8Array(nx * nz);
    for (const t of trees) {
      const a = Math.round((t.x - g.x0) / cell), b = Math.round((t.z - g.z0) / cell);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (b + j) * nx + a + i; if (k >= 0 && k < sh.length) sh[k] *= i || j ? 0.82 : 0.6; }
    }
    const q = {};
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const k = b * nx + a, x = g.x0 + a * cell, z = g.z0 + b * cell; let y;
      if (g.dist[k] < 90) {
        const pr = course.project(x, z, undefined, q);
        y = course.height(x, z);
        if (pr) { const ext = Math.min(RIBBON, course.at(pr.d > 0 ? 'exr' : 'exl', pr.s)), ad = Math.abs(pr.d); if (ad < ext - 7 && pr.s > course.s0 + 9 && pr.s < course.s1 - 9) { y -= 6; hide[k] = 1; } }
        else y = course.base(x, z);
      } else y = course.base(x, z);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const e = 5, dx = (course.base(x + e, z) - course.base(x - e, z)) / (2 * e), dz = (course.base(x, z + e) - course.base(x, z - e)) / (2 * e), l = 1 / Math.hypot(dx, 1, dz);
      nor[k * 3] = -dx * l; nor[k * 3 + 1] = l; nor[k * 3 + 2] = -dz * l;
    }
    const pa = new THREE.BufferAttribute(pos, 3), na = new THREE.BufferAttribute(nor, 3), sa = new THREE.BufferAttribute(sh, 1), C = 43;
    for (let b0 = 0; b0 < nz - 1; b0 += C) for (let a0 = 0; a0 < nx - 1; a0 += C) {
      const idx = [], bb = new THREE.Box3(), v = new THREE.Vector3();
      for (let b = b0; b < Math.min(nz - 1, b0 + C); b++) for (let a = a0; a < Math.min(nx - 1, a0 + C); a++) {
        const k = b * nx + a; if (hide[k] && hide[k + 1] && hide[k + nx] && hide[k + nx + 1]) continue;
        idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); bb.expandByPoint(v.fromArray(pos, k * 3)); bb.expandByPoint(v.fromArray(pos, (k + nx + 1) * 3));
      }
      if (!idx.length) continue;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', pa); geo.setAttribute('normal', na); geo.setAttribute('aShade', sa); geo.setIndex(idx);
      bb.expandByScalar(8); geo.boundingBox = bb; geo.boundingSphere = bb.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; this.group.add(m);
    }
  }
}
