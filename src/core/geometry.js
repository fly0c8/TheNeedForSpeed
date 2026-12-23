import * as THREE from 'three/webgpu';

/** Merge indexed or plain geometries that share the same attributes. */
export function mergeGeometries(list) {
  const src = list.map((g) => (g.index ? g : (() => { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); return g; })()));
  const out = new THREE.BufferGeometry(), names = Object.keys(src[0].attributes);
  for (const n of names) {
    const size = src[0].attributes[n].itemSize, total = src.reduce((s, g) => s + g.attributes[n].count, 0), a = new Float32Array(total * size);
    let o = 0; for (const g of src) { a.set(g.attributes[n].array, o); o += g.attributes[n].count * size; }
    out.setAttribute(n, new THREE.BufferAttribute(a, size));
  }
  const idx = []; let b = 0;
  for (const g of src) { for (const i of g.index.array) idx.push(i + b); b += g.attributes.position.count; }
  out.setIndex(idx);
  return out;
}

/** Give a geometry one flat vertex colour. */
export function paint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export function box(w, h, d, x, y, z, hex, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return paint(g, hex);
}
/** Gabled roof prism, ridge along z. */
export function roof(w, h, d, x, y, z, hex) {
  const a = w / 2, b = d / 2;
  const v = [-a, 0, b, a, 0, b, 0, h, b, a, 0, -b, -a, 0, -b, 0, h, -b, -a, 0, -b, -a, 0, b, 0, h, b, -a, 0, -b, 0, h, b, 0, h, -b, a, 0, b, a, 0, -b, 0, h, -b, a, 0, b, 0, h, -b, 0, h, b];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(36), 2)); g.setIndex([...Array(18).keys()]);
  g.translate(x, y, z); return paint(g, hex);
}
