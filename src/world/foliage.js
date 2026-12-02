// Foliage built here (the packs have no ivy): one InstancedMesh of heart-shaped leaves for every wall, one for the vine curtain.
import * as THREE from 'three';
import { makeLeafTex } from './mats.js';

const PALETTE = ['#8fb05a', '#a9c46f', '#6f9446', '#4f7a3a', '#b7cf7f'];
export function makeIvy(capacity, rnd) {
  const mat = new THREE.MeshStandardMaterial({ map: makeLeafTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, capacity); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const api = { mesh,
    add(x, y, z, size, ry, rz = 0, rx = 0) { if (mesh.count >= capacity) return; e.set(rx, ry, rz); q.setFromEuler(e); s.set(size, size, size); p.set(x, y, z); m.compose(p, q, s); mesh.setMatrixAt(mesh.count, m); mesh.setColorAt(mesh.count, c.set(PALETTE[(rnd() * PALETTE.length) | 0]).multiplyScalar(0.8 + rnd() * 0.3)); mesh.count++; },
    /** scatter leaves over a rectangle on a wall. axis 'z': wall faces ±z (spread along x); axis 'x': spread along z. */
    wall(cx, cy, cz, axis, face, w, h, n, sizeMin = 0.22, sizeMax = 0.45, skip) {
      for (let i = 0; i < n; i++) { const u = (rnd() - 0.5) * w, v = cy + (rnd() - 0.5) * h; const x = axis === 'z' ? cx + u : cx + face * 0.02, z = axis === 'z' ? cz + face * 0.02 : cz + u; if (skip?.(x, v, z)) continue;
        api.add(x, v, z, sizeMin + rnd() * (sizeMax - sizeMin), (axis === 'z' ? (face > 0 ? 0 : Math.PI) : (face > 0 ? Math.PI / 2 : -Math.PI / 2)) + (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.5); } },
    done() { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; return mesh; } };
  return api;
}

/** Vine curtain over the hidden doorway: strands whose leaves are instances, moved aside when `open` goes 0 -> 1. */
export function makeCurtain(x0, y0, z, rnd, leafMat) {
  const group = new THREE.Group(); const strands = [], leaves = [];
  const stringMat = new THREE.MeshStandardMaterial({ color: '#4d6b36', roughness: 1 });
  for (let i = 0; i < 16; i++) { const side = i < 8 ? -1 : 1, x = x0 + (((i % 8) / 7) - 0.5) * 1.3, len = 1.7 + rnd() * 0.5;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.005, len, 4), stringMat); cord.position.set(x, y0 - len / 2, z); group.add(cord);
    strands.push({ x, side, len, cord, rest: (rnd() - 0.5) * 0.05, ph: rnd() * 6 });
    for (let j = 0; j < 8; j++) leaves.push({ s: i, dy: -0.12 - j * (len / 8.4), dz: (rnd() - 0.5) * 0.05, dx: (rnd() - 0.5) * 0.1, rot: rnd() * 6, tilt: rnd() * 0.6, size: 0.17 + rnd() * 0.06 }); }
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leafMat, leaves.length); inst.frustumCulled = false; group.add(inst);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color(); leaves.forEach((l, i) => inst.setColorAt(i, col.set(PALETTE[i % PALETTE.length])));
  function update(t, open) { const o = open, k = o * o * (3 - 2 * o);
    strands.forEach((st, i) => { const dx = st.side * k * (0.85 + (i % 4) * 0.1), sx = 1 - k * 0.6; st.cord.position.x = x0 + (st.x - x0) * sx + dx; st.cord.rotation.z = st.rest + Math.sin(t * 0.8 + st.ph) * 0.03; });
    leaves.forEach((l, i) => { const st = strands[l.s]; const px = x0 + (st.x - x0) * (1 - k * 0.6) + st.side * k * (0.85 + (l.s % 4) * 0.1) + l.dx; e.set(0.1, l.rot, l.tilt + Math.sin(t * 0.8 + st.ph + l.dy) * 0.05); q.setFromEuler(e); s.set(l.size, l.size, l.size); p.set(px, y0 + l.dy, z + 0.03 + l.dz); m.compose(p, q, s); inst.setMatrixAt(i, m); });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; }
  update(0, 0); return { group, update };
}
