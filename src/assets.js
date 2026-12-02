// GLB props: one loader (meshopt + WebP textures), cached, instanced by cloning. Sizes are normalised at placement time.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map(); const base = `${import.meta.env.BASE_URL}assets/models/`;
export function loadModel(name) {
  if (!cache.has(name)) cache.set(name, new Promise((res) => loader.load(`${base}${name}.glb`, (g) => {
    const root = g.scene; root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root);
    root.traverse((o) => { if (o.isMesh) { o.frustumCulled = true; if (o.material) { o.material.envMapIntensity = 0.6; } } });
    res({ root, box, size: box.getSize(new THREE.Vector3()), animations: g.animations });
  }, undefined, (e) => { console.warn('GLB failed', name, e?.message); res(null); })));
  return cache.get(name);
}
/** Clone `name`, scale so its height (or `w` = width along the longest horizontal axis) equals the target, stand it on y. */
export async function place(parent, name, { x = 0, y = 0, z = 0, ry = 0, h, w, s, tint, rx = 0, part } = {}) {
  const m = await loadModel(name); if (!m) return null;
  let src = m.root, box = m.box, size = m.size;
  if (part !== undefined) { // plant "sheets" hold several specimens as separate nodes: take one
    const kids = m.root.children; const sel = Array.isArray(part) ? part.map((i) => kids[i % kids.length]) : [kids[part % kids.length]];
    src = new THREE.Group(); sel.forEach((c) => src.add(c.clone(true))); src.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(src); size = box.getSize(new THREE.Vector3());
  } else src = m.root.clone(true);
  const k = s ?? (h ? h / size.y : w ? w / Math.max(size.x, size.z) : 1);
  const holder = new THREE.Group(); src.scale.setScalar(k);
  src.position.set(-(box.min.x + size.x / 2) * k, -box.min.y * k, -(box.min.z + size.z / 2) * k); holder.add(src);
  holder.position.set(x, y, z); holder.rotation.set(rx, ry, 0);
  if (tint) src.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); } });
  parent.add(holder); holder.userData.size = size.clone().multiplyScalar(k); return holder;
}
export const preload = (names) => Promise.all(names.map(loadModel));
