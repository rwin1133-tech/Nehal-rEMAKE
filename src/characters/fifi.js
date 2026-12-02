// Fifi: a real-proportioned cat (CC-BY model "fifi_cat", see ASSET_MANIFEST) recoloured from the founder's photograph:
// white coat, dark cap over the head and ears, dark flank patch. Colours are painted per vertex at load time.
// Same interface as the old procedural version: { group, attention, update(dt, cam) }.
import * as THREE from 'three';
import { loadModel } from '../assets.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createFifi() {
  const root = new THREE.Group(); const pivot = new THREE.Group(); root.add(pivot); let ready = false, t = 0, yaw = 0, base = null;
  loadModel('fifi_cat').then((m) => {
    if (!m) return; const model = m.root.clone(true); const white = new THREE.Color('#f4ede0'), dark = new THREE.Color('#2b221d'), tmp = new THREE.Color();
    const box = m.box, sz = m.size; const longAxisZ = sz.z >= sz.x; // the cat is long along one horizontal axis
    // find which end is the tail: the highest vertices near an end of the long axis
    let meshes = []; model.traverse((o) => { if (o.isMesh) meshes.push(o); }); model.updateMatrixWorld(true);
    const P = new THREE.Vector3(); let topY = -1e9, topL = 0; const all = [];
    meshes.forEach((me) => { const pos = me.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { P.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld); all.push(P.y); if (P.y > topY) { topY = P.y; topL = longAxisZ ? P.z : P.x; } } });
    const mid = longAxisZ ? (box.min.z + box.max.z) / 2 : (box.min.x + box.max.x) / 2; const tailSign = topL > mid ? 1 : -1; // tail is at the end with the highest point
    const L = longAxisZ ? sz.z : sz.x, H = sz.y; const headSign = -tailSign;
    meshes.forEach((me) => {
      const pos = me.geometry.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        P.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld);
        const lng = longAxisZ ? P.z : P.x, side = longAxisZ ? P.x : P.z; const u = ((lng - mid) * headSign) / L + 0.5; // 0 tail .. 1 nose
        const v = (P.y - box.min.y) / H; const wCenter = longAxisZ ? (box.min.x + box.max.x) / 2 : (box.min.z + box.max.z) / 2; const w = (side - wCenter) / (longAxisZ ? sz.x : sz.z);
        // Markings follow the photograph: black ears + crown + back/side of the head (muzzle, chest and legs stay white),
        // one large black patch on the flank, a smaller one on the shoulder.
        const ell = (cu, cv, ru, rv) => { const a = (u - cu) / ru, b = (v - cv) / rv; return 1 - smooth(0.6, 1.0, a * a + b * b); };
        let d = smooth(0.76, 0.82, u) * smooth(0.56, 0.64, v) * (1 - smooth(0.93, 0.98, u)); // crown + ears
        d = Math.max(d, ell(0.85, 0.58, 0.07, 0.09), smooth(0.80, 0.84, u) * smooth(0.66, 0.74, v)); // cheek behind the eye, ear tips
        const near = w < 0 ? 1 : 0.0; // the viewer-side flank is the marked one; the far side carries a smaller patch
        d = Math.max(d, ell(0.46, 0.42, 0.14, 0.17) * (near ? 1 : 0.8), ell(0.68, 0.40, 0.07, 0.11) * near);
        tmp.copy(white).lerp(dark, Math.min(1, d)); col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      }
      me.geometry = me.geometry.clone(); me.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
      me.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    });
    // orient so the nose points to +z, stand on y=0, centre, scale to ~0.62 m long (nose to tail root)
    const holder = new THREE.Group(); holder.add(model); const k = 0.70 / L; model.scale.setScalar(k);
    model.position.set(-(box.min.x + sz.x / 2) * k, -box.min.y * k, -(box.min.z + sz.z / 2) * k);
    holder.rotation.y = longAxisZ ? (headSign > 0 ? 0 : Math.PI) : (headSign > 0 ? Math.PI / 2 : -Math.PI / 2);
    pivot.add(holder); base = holder; ready = true;
  });
  return {
    group: root, attention: false,
    update(dt, cam) {
      t += dt; if (!ready) return; base.scale.y = 1 + Math.sin(t * 1.7) * 0.012; base.position.y = 0;
      let ty = 0; if (this.attention && cam) { const wp = new THREE.Vector3().setFromMatrixPosition(root.matrixWorld); const local = cam.position.clone().sub(wp).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()).invert()); ty = Math.max(-0.9, Math.min(0.9, Math.atan2(local.x, local.z))); }
      yaw += (ty - yaw) * Math.min(1, dt * 1.4); pivot.rotation.y = yaw;
    },
  };
}
