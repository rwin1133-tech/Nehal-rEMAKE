// World context: shared helpers (lights, glow sprites, candles, tappable hit-spheres with coloured halos, collision) and the build order.
import * as THREE from 'three';
import { makeMats, makeGlowTex, makeGardenView } from './mats.js';
import { Collision } from '../nav.js';
import { mulberry } from '../utils/rng.js';
import { buildShell } from './shell.js';
import { furnish } from './furnish.js';

const HALO = { fifi: '#ffb35c', tray: '#ffb35c', alchemist: '#f0cf5a', notebook: '#f4a3bd', sketchbook: '#7fd0ee', camera: '#b9a8ff', water: '#6fdcec', seed: '#b8ea5a', envelope: '#ffe28a', vines: '#9cf08c', book: '#a6d97e', photo: '#ffd27a', plant: '#86e07a', garden: '#ff9fc6' };

export async function buildWorld(scene) {
  const root = new THREE.Group(); scene.add(root); const hidden = new THREE.Group(); hidden.visible = false; scene.add(hidden);
  const glowTex = makeGlowTex();
  const ctx = { scene, root, hidden, mats: makeMats(), rnd: mulberry(11), col: new Collision(), hits: [], halos: [], flames: [], steams: [], lights: {}, gardenView: makeGardenView(), tray: new THREE.Group(), vineOpen: 0, time: { value: 0 }, bird: null };
  ctx.collision = ctx.col; root.add(ctx.tray);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }); const hitGroup = new THREE.Group(); root.add(hitGroup);
  const glowMats = new Map(); const gm = (c) => { if (!glowMats.has(c)) glowMats.set(c, new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); return glowMats.get(c); };
  ctx.glowSprite = (x, y, z, size, opacity = 0.5, color = '#ffd48a', parent = root) => { const s = new THREE.Sprite(gm(color).clone()); s.material.opacity = opacity; s.position.set(x, y, z); s.scale.setScalar(size); s.renderOrder = 5; parent.add(s); return s; };
  ctx.pendant = (x, y, z, drop = 0.8) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.2, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#b8733d', metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide })); c.position.set(x, y - drop, z); root.add(c);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, drop, 3), new THREE.MeshBasicMaterial({ color: '#3a2b20' })); wire.position.set(x, y - drop / 2, z); root.add(wire); ctx.glowSprite(x, y - drop - 0.06, z, 0.9, 0.6); };
  ctx.candle = (x, y, z, parent = root, h = 0.12) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, h, 10), new THREE.MeshStandardMaterial({ color: '#f1e6cd', roughness: 0.6 })); c.position.set(x, y + h / 2, z); parent.add(c);
    const f = new THREE.Sprite(gm('#ffc069').clone()); f.material.opacity = 0.95; f.position.set(x, y + h + 0.04, z); f.scale.set(0.05, 0.1, 1); f.userData.ph = Math.random() * 6; parent.add(f); ctx.flames.push(f); ctx.glowSprite(x, y + h + 0.05, z, 0.34, 0.45, '#ffcf85', parent); };
  ctx.light = (name, x, y, z, color = '#ffc98a', intensity = 6, dist = 7) => { const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, y, z); l.userData.base = intensity; root.add(l); ctx.lights[name] = l; return l; };
  ctx.steam = (x, y, z) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false })); s.userData = { x, y, z, ph: Math.random() }; s.position.set(x, y, z); root.add(s); ctx.steams.push(s); return s; };
  /** A tappable sphere with a soft halo coloured after the object (gold book, pink notebook, orange Fifi ...). */
  ctx.hit = (x, y, z, r, id, area, halo = true) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), hitMat); m.position.set(x, y, z); m.userData = { id, area, r }; hitGroup.add(m); ctx.hits.push(m);
    if (halo) { const c = HALO[id.split(':')[0]] || '#ffe6a0'; const s = new THREE.Sprite(gm(c).clone()); s.material.depthTest = false; s.position.set(x, y, z); const sz = Math.max(0.55, r * 2.6); s.scale.setScalar(sz); s.renderOrder = 20; s.userData = { base: sz, ph: Math.random() * 6 }; hitGroup.add(s); m.userData.halo = s; ctx.halos.push(m); } return m; };

  // ---------------------------------------------------------------- light: warm late afternoon, one art-directed setup
  const sun = new THREE.DirectionalLight('#ffd9a3', 2.6); sun.position.set(-5, 11, 7); sun.target.position.set(0, 0, -5); scene.add(sun, sun.target); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; ctx.sun = sun;
  scene.add(new THREE.HemisphereLight('#fff2d6', '#8c9a5a', 0.85));
  ctx.light('window', -6.2, 2.4, -9.6, '#ffd7a0', 5, 6); ctx.light('reading', -5.2, 2.2, -4.0, '#ffc98a', 6, 6); ctx.light('hall', 0, 3.4, -2.2, '#ffd9a8', 9, 9); ctx.light('counter', 6.0, 2.6, 1.6, '#ffbf8a', 8, 6.5); hidden.add(ctx.light('hidden', 3.0, 3.0, -16.0, '#ffe7b0', 7, 9));

  buildShell(ctx);
  await furnish(ctx);
  return ctx;
}
