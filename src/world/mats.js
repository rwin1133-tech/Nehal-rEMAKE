// Materials: Poly Haven PBR sets (CC0) tinted into the Nehāl palette + a few small canvas textures generated here.
import * as THREE from 'three';

const base = `${import.meta.env.BASE_URL}assets/tex/`;
const tl = new THREE.TextureLoader();
const load = (n, srgb) => { const t = tl.load(`${base}${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
const pbr = (k, o = {}) => new THREE.MeshStandardMaterial({ map: load(`${k}_d`, true), normalMap: load(`${k}_n`), roughnessMap: load(`${k}_r`), roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8), ...o });

export function makeMats() {
  return {
    plaster: pbr('plaster', { color: '#c8d28f' }),      // hall walls: light olive plaster
    plasterDeep: pbr('plaster', { color: '#9eab63' }),  // deeper olive for reveals / garden
    stucco: pbr('stucco', { color: '#f2e9d3' }),        // facade: warm cream stucco
    moss: pbr('moss', { color: '#a9bd78' }),            // hidden garden walls
    floor: pbr('floor', { color: '#ffe2b0' }),          // stamped concrete
    tile: pbr('tile', { color: '#d8c7a4' }),
    wood: pbr('wood', { color: '#9c8468' }),            // dark wood (tinted a touch warmer)
    woodDark: pbr('wood', { color: '#66554a' }),
    pink: pbr('plaster', { color: '#e5b2a8' }),
    ground: pbr('moss', { color: '#7c9650' }),
    paper: new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ color: '#ffe2a0' }),
    brass: new THREE.MeshStandardMaterial({ color: '#b98a45', metalness: 0.85, roughness: 0.4 }),
    matte: (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }),
  };
}

/** Project UVs from world-space position (metres / `size`) along the dominant normal axis, so any wall/floor tiles the same. */
export function projectUV(geo, size = 1.6) {
  geo = geo.index ? geo.toNonIndexed() : geo; geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / size; uv[i * 2 + 1] = v / size; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
export const at = (geo, x, y, z, ry = 0, rx = 0, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); return geo; };

// ---- small generated textures (nothing in the asset packs covers these)
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function makeGlowTex() { const c = cv(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function makeLeafTex() { // heart-shaped ivy leaf with veins, alpha-cut
  const c = cv(128, 128), g = c.getContext('2d'); g.translate(64, 64);
  const grad = g.createLinearGradient(0, -60, 0, 60); grad.addColorStop(0, '#8fb25a'); grad.addColorStop(1, '#4d7a35');
  g.fillStyle = grad; g.beginPath(); g.moveTo(0, 58); g.bezierCurveTo(-70, 10, -46, -62, 0, -26); g.bezierCurveTo(46, -62, 70, 10, 0, 58); g.fill();
  g.strokeStyle = 'rgba(230,245,190,.55)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 56); g.lineTo(0, -18); for (const s of [-1, 1]) for (const y of [34, 12, -6]) { g.moveTo(0, y); g.lineTo(s * 30, y - 16); } g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function makeGardenView() { const c = cv(256, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#f7e7b8'); gr.addColorStop(0.45, '#cfd89a'); gr.addColorStop(1, '#5d7d3b'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { g.fillStyle = ['#4d7035aa', '#7d9a52aa', '#a8bf6aaa'][i % 3]; g.beginPath(); g.ellipse(r() * 256, 80 + r() * 176, 8 + r() * 18, 14 + r() * 24, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function makeRugTex() { const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#d9a6a0'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#f1dcc8'; for (let i = 1; i < 6; i++) { g.lineWidth = 6; g.beginPath(); g.arc(128, 128, i * 20, 0, 7); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
