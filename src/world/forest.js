// Spruce and larch forest: placement, two levels of detail, and the baked tree shadows.
import * as THREE from 'three/webgpu';
import { texture, uv, mix, vec3, float } from 'three/tsl';
import { mergeGeometries } from '../core/geometry.js';
import { rng, noise2, keyed, clamp, smoothstep } from '../core/math.js';
import { branchTexture } from './textures.js';

const CELL = 170;

// How densely the forest stands beside the course, left and right of the nets.
const DENSITY_L = keyed([[-60, 0.1], [120, 0.15], [260, 0.5], [500, 0.9], [760, 1], [1300, 1], [1560, 0.5], [1640, 0.1], [1980, 0.1], [2080, 0.55], [2330, 0.7], [2560, 0.6], [2640, 0.25], [2760, 0.45], [2900, 0.3], [3000, 0.02]]);
const DENSITY_R = keyed([[-60, 0.1], [120, 0.3], [330, 0.8], [700, 1], [1300, 1], [1580, 0.7], [1680, 0.3], [2000, 0.35], [2100, 0.7], [2400, 0.9], [2600, 0.6], [2700, 0.12], [2900, 0.05], [3010, 0.02]]);

function treeGeometry(rings, seg, seed) {
  const r = rng(seed), parts = [];
  for (let i = 0; i < rings; i++) {
    const t = i / rings, top = 1 - t * 0.86, h = (1.75 / rings) * (0.75 + t * 0.45), R0 = 0.015 + t * 0.035, R1 = (0.06 + 0.21 * Math.pow(t + 0.06, 0.8)) * (0.92 + r() * 0.16);
    const pos = [], uvs = [], nor = [], idx = [], off = r() * 6;
    for (let k = 0; k <= seg; k++) {
      const a = off + k / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), wob = 1 + (r() - 0.5) * 0.16;
      const e = k === seg ? pos.slice(3, 6) : [s * R1 * wob, top - h, c * R1 * wob];
      pos.push(s * R0, top, c * R0, ...e);
      uvs.push(k / seg * 2, 1, k / seg * 2, 0);
      nor.push(s * 0.55, 0.83, c * 0.55, s * 0.8, 0.6, c * 0.8);
      if (k) { const b = k * 2; idx.push(b - 2, b - 1, b, b, b - 1, b + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

export function plantForest(course, quality) {
  const r = rng(course.def.seed), g = course.grid, trees = [], q = {};
  const add = (x, z, d, s, larch) => {
    const y = course.height(x, z, s) - 0.25;
    const big = 0.75 + r() * 0.6;
    trees.push({ x, y, z, h: (larch ? 15 : 17) * big, r: (0.85 + r() * 0.4), rot: r() * 6.28, tone: r(), larch, s, d });
  };
  // Along the course
  const dens = quality.trees;
  for (let s = -36; s < course.s1; s += 2.6) for (const side of [-1, 1]) {
    const p = (side < 0 ? DENSITY_L : DENSITY_R)(s);
    const net = course.at(side < 0 ? 'wl' : 'wr', s), lim = course.at(side < 0 ? 'exl' : 'exr', s);
    for (let k = 0; k < 5; k++) {
      if (r() > p * 0.62 * dens) continue;
      const d = net + 5 + Math.pow(r(), 1.3) * 62;
      if (d > lim * 1.15 + 8) continue;
      const clump = noise2(s * 0.03, side * d * 0.05 + 50 * side);
      if (clump < -0.25 + (1 - p) * 0.5) continue;
      const w = course.point(s + r() * 2.6, d * side);
      const pr = course.project(w.x, w.z, undefined, q); // another part of the course may be close
      if (pr) { const wn = course.at(pr.d < 0 ? 'wl' : 'wr', pr.s); if (Math.abs(pr.d) < wn + 4) continue; }
      add(w.x, w.z, pr ? pr.d : d * side, pr ? pr.s : s, s > 2060 && s < 2420 && r() < 0.7);
    }
  }
  // Everywhere else on the mountain
  const span = 11.5 / Math.sqrt(dens);
  for (let z = g.z0 + 60; z < g.z0 + (g.nz - 1) * g.cell - 60; z += span) for (let x = g.x0 + 60; x < g.x0 + (g.nx - 1) * g.cell - 60; x += span) {
    const px = x + (r() - 0.5) * span, pz = z + (r() - 0.5) * span;
    const a = Math.round((px - g.x0) / g.cell), b = Math.round((pz - g.z0) / g.cell), dist = g.dist[b * g.nx + a];
    if (dist < 74 || dist > 620) continue;
    const y = g.h[b * g.nx + a];
    const mask = noise2(px * 0.0055 + 20, pz * 0.0055) + 0.35 * noise2(px * 0.03, pz * 0.03) + smoothstep(8, 90, y) * 0.65 - 0.42;
    if (mask < 0 || r() > clamp(mask * 3) * (dist > 330 ? 0.5 : 0.8)) continue;
    add(px, pz, 999, undefined, false);
  }
  return trees;
}

/** Projects tree shadows onto the strip around the course. Returns light 0..1 in (s, d) space. */
export function bakeShadows(course, trees, sun, W, H, halfWidth) {
  const map = new Float32Array(W * H).fill(1), q = {};
  const L = course.s1 - course.s0;
  for (const t of trees) {
    if (Math.abs(t.d) > 120) continue;
    let hint = t.s;
    for (let k = 1; k <= 9; k++) {
      const f = k / 9.5, h0 = t.y + t.h * f; let x = t.x, z = t.z, y = h0;
      const st = 2.4; let hit = false;
      for (let i = 0; i < 40; i++) {
        x -= sun.x * st; y -= sun.y * st; z -= sun.z * st;
        const pr = course.project(x, z, hint, q); if (Math.abs(pr.d) > 110) break;
        hint = pr.s;
        if (y < course.heightSD(pr.f, pr.d, x, z)) { hit = true; break; }
      }
      if (!hit) continue;
      const rad = t.h * t.r * 0.21 * (1.1 - f) + 0.5;
      const u = (q.s - course.s0) / L * W, v = (q.d + halfWidth) / (2 * halfWidth) * H, ru = rad / L * W, rv = rad / (2 * halfWidth) * H;
      for (let j = Math.max(0, Math.floor(v - rv - 1)); j <= Math.min(H - 1, v + rv + 1); j++) for (let i = Math.max(0, Math.floor(u - ru - 1)); i <= Math.min(W - 1, u + ru + 1); i++) {
        const e = Math.hypot((i + 0.5 - u) / ru, (j + 0.5 - v) / rv);
        const o = clamp((1.25 - e) / 0.5) * (t.larch ? 0.5 : 0.92);
        const m = j * W + i; map[m] = Math.min(map[m], 1 - o);
      }
    }
  }
  return map;
}

export class Forest {
  constructor(scene, trees, quality) {
    this.cells = []; this.near = quality.treeLod;
    const geoN = { spruce: treeGeometry(8, 8, 4), larch: treeGeometry(9, 6, 8) }, geoF = treeGeometry(3, 5, 2);
    const mat = {};
    for (const k of ['spruce', 'larch']) {
      const m = mat[k] = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide, alphaTest: 0.42 });
      const t = texture(branchTexture(k), uv()); m.colorNode = t;
    }
    const far = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const ft = texture(branchTexture('spruce'), uv().mul(float(1)).mul(vec3(1, 0.5, 1).xy).add(vec3(0, 0.5, 0).xy));
    far.colorNode = mix(vec3(0.028, 0.06, 0.042), ft.rgb, 0.65);
    const buckets = new Map();
    for (const t of trees) { const k = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(t); }
    const o = new THREE.Object3D(), c = new THREE.Color();
    const inst = (geo, m, list) => {
      const im = new THREE.InstancedMesh(geo, m, list.length);
      list.forEach((t, i) => {
        o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.rot, 0); o.scale.set(t.h * t.r, t.h, t.h * t.r); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        const v = 0.8 + t.tone * 0.45; im.setColorAt(i, c.setRGB(v * (0.95 + t.tone * 0.1), v, v));
      });
      im.computeBoundingSphere(); im.matrixAutoUpdate = false; scene.add(im); return im;
    };
    for (const list of buckets.values()) {
      const sp = list.filter((t) => !t.larch), la = list.filter((t) => t.larch), cell = { near: [], far: [], x: 0, y: 0, z: 0 };
      if (sp.length) cell.near.push(inst(geoN.spruce, mat.spruce, sp));
      if (la.length) cell.near.push(inst(geoN.larch, mat.larch, la));
      cell.far.push(inst(geoF, far, list));
      for (const t of list) { cell.x += t.x / list.length; cell.y += t.y / list.length; cell.z += t.z / list.length; }
      this.cells.push(cell);
    }
  }
  update(cam) {
    for (const c of this.cells) {
      const n = Math.hypot(cam.x - c.x, cam.y - c.y, cam.z - c.z) < this.near;
      for (const m of c.near) m.visible = n; for (const m of c.far) m.visible = !n;
    }
  }
}
