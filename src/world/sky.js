// Sun, sky dome, haze and the ring of mountains on the horizon.
import * as THREE from 'three/webgpu';
import { color, uniform, positionWorld, cameraPosition, normalize, vec3, vec2, mix, smoothstep, pow, max, dot, texture, fog, densityFogFactor, float, normalWorld, positionLocal } from 'three/tsl';
import { fbm, smoothstep as ss, noise2 } from '../core/math.js';

export const WEATHER = {
  sun: { name: 'Sunshine', zenith: 0x0f4fae, horizon: 0xa9d0f0, sun: 0xfff1dc, sunI: 3.5, hemi: 1.15, hemiSky: 0xb4cff5, fog: 0xa8c9e8, fogD: 0.00012, snow: 0, clouds: 0.55, spray: 0xeef5ff, exposure: 1.14 },
  snow: { name: 'Snowfall', zenith: 0xaebccb, horizon: 0xd3dce5, sun: 0xf2f4f8, sunI: 0.9, hemi: 2.7, hemiSky: 0xd6e2f0, fog: 0xcfd9e3, fogD: 0.0021, snow: 1, clouds: 0, spray: 0xdfe6ee, exposure: 0.95 },
  dusk: { name: 'Last light', zenith: 0x24407f, horizon: 0xf3c7a0, sun: 0xffcda3, sunI: 3.3, hemi: 1.15, hemiSky: 0xa3b4e0, fog: 0xdcc3b8, fogD: 0.00022, snow: 0, clouds: 0.8, spray: 0xe2c6bd, exposure: 1.05 },
};

export class Sky {
  constructor(scene, course, detail) {
    this.scene = scene;
    const u = this.u = { zenith: uniform(new THREE.Color()), horizon: uniform(new THREE.Color()), sunCol: uniform(new THREE.Color()), sunDir: uniform(new THREE.Vector3()), clouds: uniform(0.5), fog: uniform(new THREE.Color()), fogD: uniform(0.0002) };
    // The sun stands over the uphill-right shoulder, so the forest throws long shadows on the piste.
    const up = course.up; const right = { x: -up.z, z: up.x };
    this.sunDir = new THREE.Vector3(up.x * 0.42 + right.x * -0.9, 0.64, up.z * 0.42 + right.z * -0.9).normalize();
    const at = course.def.world.sun; // a fixed compass direction, if the course has one
    if (at) { const a = at.azimuth * Math.PI / 180; this.sunDir.set(Math.sin(a), at.height, -Math.cos(a)).normalize(); }
    u.sunDir.value.copy(this.sunDir);

    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = sc.bottom = -30; sc.right = sc.top = 30; sc.near = 10; sc.far = 260;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2;
    scene.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xdfe9f7, 1); scene.add(this.hemi);

    const dir = normalize(positionWorld.sub(cameraPosition));
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    const e = max(dir.y, 0);
    let col = mix(u.horizon, u.zenith, pow(smoothstep(0, 0.5, e), 0.55));
    const sd = max(dot(dir, u.sunDir), 0);
    col = col.add(u.sunCol.mul(pow(sd, 900).mul(14).add(pow(sd, 60).mul(0.35)).add(pow(sd, 8).mul(0.16))));
    const cuv = dir.xz.div(e.add(0.16));
    const c = texture(detail, cuv.mul(vec2(0.05, 0.09))).b.mul(0.6).add(texture(detail, cuv.mul(vec2(0.17, 0.33))).b.mul(0.4));
    col = mix(col, vec3(1, 0.99, 0.98), smoothstep(0.52, 0.78, c).mul(u.clouds).mul(smoothstep(0.02, 0.2, e)));
    m.colorNode = col;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(11000, 32, 20), m);
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    scene.fogNode = fog(u.fog, densityFogFactor(u.fogD));
    scene.add(this.#mountains(course, detail));
  }

  #mountains(course, detail) {
    const g = course.grid, cx = course.mid.x, cz = course.mid.z, A = course.def.world.far.ridge ? 420 : 220, R = course.def.world.far.ridge ? 96 : 64;
    const hx = (g.nx - 1) * g.cell / 2, hz = (g.nz - 1) * g.cell / 2;
    const pos = new Float32Array((A + 1) * R * 3), idx = [];
    for (let r = 0; r < R; r++) for (let a = 0; a <= A; a++) {
      const an = a / A * Math.PI * 2, sx = Math.sin(an), cz2 = Math.cos(an);
      // The inner ring follows the rectangle of the detailed terrain.
      const edge = Math.min(hx / Math.max(1e-6, Math.abs(sx)), hz / Math.max(1e-6, Math.abs(cz2)));
      const t = r / (R - 1), rad = edge * 0.975 + (9500 - edge) * Math.pow(t, 1.9);
      const x = cx + sx * rad, z = cz + cz2 * rad, i = (r * (A + 1) + a) * 3;
      pos[i] = x; pos[i + 1] = course.far(x, z) - (r === 0 ? 30 : r === 1 ? 4 : 0); pos[i + 2] = z;
      if (r && a) { const p = r * (A + 1) + a, q = p - A - 1; idx.push(q - 1, p - 1, p, q - 1, p, q); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 });
    const n1 = texture(detail, positionWorld.xz.mul(0.0016)).b, q = vec2(positionWorld.x.mul(0.8).add(positionWorld.z.mul(0.6)), positionWorld.z.mul(0.8).sub(positionWorld.x.mul(0.6)));
    // Two rotated scales hide the repeat of the noise texture.
    const n2 = texture(detail, positionWorld.xz.mul(0.0085)).b.mul(0.5).add(texture(detail, q.mul(0.0031)).b.mul(0.5)).sub(0.5).mul(1.5).add(0.5);
    const alt = positionWorld.y, steep = float(1).sub(normalWorld.y);
    const rock = smoothstep(0.26, 0.42, steep.add(n2.sub(0.5).mul(0.35)));
    const forest = smoothstep(0.36, 0.72, n1.mul(0.5).add(n2.mul(0.55))).mul(smoothstep(620, 900, alt.add(n2.mul(200))).oneMinus()).mul(smoothstep(-15, 40, alt));
    let c = mix(color(0xe9f0f8), color(0x6d7683), rock.mul(0.85));
    c = mix(c, color(0x33463f), forest.mul(0.9));
    m.colorNode = c;
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    return mesh;
  }

  set(id) {
    const w = this.w = WEATHER[id] || WEATHER.sun, u = this.u;
    u.zenith.value.set(w.zenith); u.horizon.value.set(w.horizon); u.sunCol.value.set(w.sun); u.clouds.value = w.clouds;
    if (w.snow) u.sunCol.value.multiplyScalar(0.05);
    u.fog.value.set(w.fog); u.fogD.value = w.fogD;
    this.sun.color.set(w.sun); this.sun.intensity = w.sunI; this.hemi.color.set(w.hemiSky); this.hemi.intensity = w.hemi;
  }

  /** Keep the shadow window on the racer and snap it to texels so edges do not crawl. */
  follow(p, cam) {
    this.dome.position.copy(cam);
    const s = this.sun, size = 60 / s.shadow.mapSize.x;
    const d = this.sunDir, rx = new THREE.Vector3(0, 1, 0).cross(d).normalize(), ry = d.clone().cross(rx);
    const a = Math.round(p.dot(rx) / size) * size, b = Math.round(p.dot(ry) / size) * size, c = p.dot(d);
    s.target.position.set(0, 0, 0).addScaledVector(rx, a).addScaledVector(ry, b).addScaledVector(d, c);
    s.position.copy(s.target.position).addScaledVector(d, 130);
    s.target.updateMatrixWorld();
  }
}
