// Snow spray, falling snow, and the tracks the skis leave behind.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, uniform, vec3, vec4, float, cameraViewMatrix, cameraProjectionMatrix, positionGeometry, positionLocal, cameraPosition, time, mod, sin, smoothstep, hash, instanceIndex } from 'three/tsl';
import { puffTexture } from './textures.js';

export class Spray {
  constructor(scene, count) {
    this.n = count; this.i = 0;
    this.p = new Float32Array(count * 4); this.v = new Float32Array(count * 3); this.life = new Float32Array(count); this.max = new Float32Array(count).fill(1); this.size = new Float32Array(count); this.al = new Float32Array(count);
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = count;
    this.aP = new THREE.InstancedBufferAttribute(this.p, 4); this.aP.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', this.aP);
    this.col = new Float32Array(count); this.aA = new THREE.InstancedBufferAttribute(this.col, 1); this.aA.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAlpha', this.aA);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: true });
    this.tint = uniform(new THREE.Color(0.93, 0.96, 1));
    const ip = attribute('iPos', 'vec4');
    m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(ip.xyz, 1)).add(vec4(positionGeometry.xy.mul(ip.w), 0, 0)));
    m.colorNode = this.tint; m.opacityNode = texture(puffTexture(), uv()).a.mul(attribute('iAlpha', 'float')); m.fog = false;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, size, life, alpha = 0.6) {
    const i = this.i = (this.i + 1) % this.n;
    this.p[i * 4] = x; this.p[i * 4 + 1] = y; this.p[i * 4 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = this.max[i] = life; this.size[i] = size; this.al[i] = alpha;
  }
  update(dt) {
    const k = Math.exp(-2.4 * dt);
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.col[i] = 0; this.p[i * 4 + 3] = 0; continue; }
      this.life[i] -= dt; const t = Math.max(0, this.life[i] / this.max[i]);
      this.v[i * 3] *= k; this.v[i * 3 + 1] = this.v[i * 3 + 1] * k - 6 * dt; this.v[i * 3 + 2] *= k;
      this.p[i * 4] += this.v[i * 3] * dt; this.p[i * 4 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 4 + 2] += this.v[i * 3 + 2] * dt;
      this.p[i * 4 + 3] = this.size[i] * (1 + (1 - t) * 3.2); this.col[i] = this.al[i] * t * t;
    }
    this.aP.needsUpdate = this.aA.needsUpdate = true;
  }
  clear() { this.life.fill(0); this.update(0); }
}

/** Flakes wrap around the camera, so a few thousand fill the whole mountain. */
export class Snowfall {
  constructor(scene, count) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = count;
    const a = new Float32Array(count * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('iRnd', new THREE.InstancedBufferAttribute(a, 3));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); const r = attribute('iRnd', 'vec3'), B = float(36);
    const fall = vec3(time.mul(1.3).add(sin(time.add(r.x.mul(40))).mul(0.4)), time.mul(-2.2).mul(r.y.mul(0.5).add(0.8)), time.mul(0.7));
    const w = mod(r.mul(B).add(fall).sub(cameraPosition), B).sub(B.mul(0.5)).add(cameraPosition);
    m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(w, 1)).add(vec4(positionGeometry.xy.mul(r.z.mul(0.03).add(0.03)), 0, 0)));
    m.colorNode = vec3(1); m.opacityNode = texture(puffTexture(), uv()).a.mul(0.85); m.fog = false;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh);
  }
}

/** Two thin grooves behind the skis. */
export class Tracks {
  constructor(scene, len = 420) {
    this.len = len; this.h = 0; this.count = 0;
    const g = this.g = new THREE.BufferGeometry(), nv = len * 4;
    this.pos = new Float32Array(nv * 3); this.a = new Float32Array(nv);
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage); this.aA = new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('aA', this.aA);
    const idx = []; for (let i = 0; i < len; i++) { const n = (i + 1) % len; for (const o of [0, 2]) idx.push(i * 4 + o, n * 4 + o, i * 4 + o + 1, i * 4 + o + 1, n * 4 + o, n * 4 + o + 1); }
    g.setIndex(idx);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.colorNode = vec3(0.10, 0.17, 0.32); m.opacityNode = attribute('aA', 'float');
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  /** a, b: ski centres; rx, rz: right vector; width of the groove; alpha 0 breaks the track. */
  push(a, b, rx, rz, width, alpha, height) {
    const i = this.h * 4, put = (k, p, o) => { const x = p.x + rx * o, z = p.z + rz * o; this.pos[(i + k) * 3] = x; this.pos[(i + k) * 3 + 1] = height(x, z) + 0.035; this.pos[(i + k) * 3 + 2] = z; };
    put(0, a, -width); put(1, a, width); put(2, b, -width); put(3, b, width);
    for (let k = 0; k < 4; k++) this.a[i + k] = alpha;
    this.h = (this.h + 1) % this.len;
    for (let k = 0; k < 4; k++) this.a[this.h * 4 + k] = 0; // hide the seam of the ring buffer
    const n = (this.h + 1) % this.len; for (let k = 0; k < 4; k++) this.a[n * 4 + k] = 0;
    this.aPos.needsUpdate = this.aA.needsUpdate = true;
  }
  clear() { this.a.fill(0); this.aA.needsUpdate = true; }
}
