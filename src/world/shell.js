// The building. Everything follows the reference sheet: round wooden arch with a green book-niche reveal under the gold logo,
// cream stucco courtyard wall, the curved counter under a pink dome to the right of the arch, an olive plaster hall with a skylight,
// root-like wooden details. Written from scratch; PBR surfaces come from mats.js, the rest is geometry.
import * as THREE from 'three';
import { projectUV, at } from './mats.js';

const HALL = { x0: -7.5, x1: 7.5, z0: 0, z1: -13, h: 4.5 };
export { HALL };

/** Closed outline of an organic arch (wide at the foot, bulging, then a round crown). Points go up the right side and down the left. */
export function archOutline(k = 1, yBase = -0.1, n = 36) {
  const ctrl = [[1.22, yBase], [1.26, 0.9], [1.44, 1.9], [1.44, 2.7], [1.06, 3.35], [0, 3.72]].map(([x, y]) => new THREE.Vector2(x * k, y < 0 ? y : y * k));
  const right = new THREE.SplineCurve(ctrl).getPoints(n); const left = right.slice(0, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y));
  return [...right, ...left];
}
const shapeOf = (pts) => new THREE.Shape(pts);

function wallWithHole(w, h, y0, hole, depth, mat, x = 0, y = 0, z = 0) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y0 + h); s.lineTo(-w / 2, y0 + h); s.closePath(); if (hole) s.holes.push(new THREE.Path(hole.slice().reverse()));
  const g = projectUV(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2), 1.8); at(g, x, y, z);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
/** a band following an outline: used for the wooden frame of an arch */
function frameBand(outline, thick, depth, mat, lift = 0) {
  const outer = outline.map((p) => { const d = Math.hypot(p.x, p.y - 1.9) || 1; const grow = thick * (1 + 0.9 * Math.max(0, 1 - p.y / 1.4)); return new THREE.Vector2(p.x + (p.x / d) * grow, p.y + ((p.y - 1.9) / d) * grow * 0.85); });
  const s = new THREE.Shape(outer); s.holes.push(new THREE.Path(outline.slice().reverse()));
  const g = projectUV(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 4 }), 1.2); at(g, 0, 0, lift);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}

export function textPlane(lines, { w = 3, font = 600, color = '#5b4a2e', size = 56, align = 'right', lh = 1.9, opacity = 0.9 } = {}) {
  const cv = document.createElement('canvas'), W = 1024, H = Math.ceil(lines.length * size * lh + size); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  g.direction = 'rtl'; g.textAlign = align; g.fillStyle = color; g.font = `${font} ${size}px Vazirmatn, Tahoma, sans-serif`; lines.forEach((l, i) => g.fillText(l, align === 'right' ? W - 20 : W / 2, size * lh * (i + 0.9)));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * H) / W), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity, depthWrite: false })); m.userData.redraw = () => { t.needsUpdate = true; }; return m;
}

export function buildShell(ctx) {
  const { root, mats: M } = ctx, add = (o, p = root) => (p.add(o), o);
  const box = (w, h, d, mat, x, y, z, ry = 0, shadow = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = shadow; m.receiveShadow = true; return add(m); };
  const ubox = (w, h, d, mat, x, y, z, ry = 0) => { const g = projectUV(new THREE.BoxGeometry(w, h, d), 1.6); at(g, x, y, z, ry); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return add(m); };

  // ---------------------------------------------------------------- ground
  const floorGeo = projectUV(new THREE.PlaneGeometry(20, 25).rotateX(-Math.PI / 2), 2.2); at(floorGeo, 0, 0, -1.5);
  const floor = new THREE.Mesh(floorGeo, M.floor); floor.receiveShadow = true; add(floor);

  // ---------------------------------------------------------------- facade (z = 0, faces the courtyard)
  const hole = archOutline(1); const FW = 18, FH = 7.4;
  const facade = wallWithHole(FW, FH, -0.1, hole, 0.3, M.stucco, 0, 0, 0); add(facade);
  const inner = wallWithHole(15, HALL.h, -0.1, archOutline(0.97), 0.06, M.plaster, 0, 0, -0.2); add(inner);
  const frame = frameBand(hole, 0.26, 0.5, M.wood, -0.1); add(frame);
  // reveal tunnel (olive-green, with lit book niches)
  { const pts = archOutline(0.9, -0.05, 28); const lenZ = 1.1; const pos = [], idx = []; pts.forEach((p) => { pos.push(p.x, p.y, 0.15, p.x, p.y, 0.15 - lenZ); });
    for (let i = 0; i < pts.length; i++) { const a = i * 2, b = ((i + 1) % pts.length) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const tun = new THREE.Mesh(projectUV(g, 1.2), M.plasterDeep.clone()); tun.material.side = THREE.DoubleSide; tun.material.color.set('#8aa05a'); add(tun); }
  // ---- logo (gold, the supplied brand file) with a soft glow
  const logoTex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/brand/nehal-logo.png`); logoTex.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7 * 0.7), new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, alphaTest: 0.1, roughness: 0.5, metalness: 0.25, emissive: '#3b3000', emissiveMap: logoTex, emissiveIntensity: 0.5 })); logo.position.set(0, 5.1, 0.2); add(logo);
  ctx.glowSprite(0, 5.1, 0.5, 5.2, 0.42, '#ffe9b0');
  // ---- wall copy from the reference sheet
  const t1 = textPlane(['ورود به غرفه‌ی نهال', 'آغاز یک سفر رویایی', 'به دنیای خودشناسی است.'], { w: 3.3, size: 60 }); t1.position.set(-6.2, 3.0, 0.17); add(t1);
  // ---- courtyard walls
  ubox(0.3, 4.4, 11, M.stucco, -9, 2.2, 5.5); ubox(0.3, 4.4, 11, M.stucco, 9, 2.2, 5.5); ubox(18.3, 4.4, 0.3, M.stucco, 0, 2.2, 11);
  // ---------------------------------------------------------------- the counter (kiosk) right of the arch, outside, under the pink dome
  const cx = 6.0, cz = -0.1;
  { const g = new THREE.CylinderGeometry(2.35, 2.35, 1.0, 36, 1, true, -Math.PI / 2, Math.PI); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 1.6); g.scale(1, 1, 0.85); g.translate(cx, 0.5, cz);
    const body = new THREE.Mesh(g, M.wood); body.castShadow = body.receiveShadow = true; add(body);
    const rg = new THREE.RingGeometry(1.55, 2.5, 36, 1, Math.PI, Math.PI); rg.rotateX(-Math.PI / 2); rg.scale(1, 1, 0.85); rg.translate(cx, 1.02, cz); const ruv = rg.attributes.uv; for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) * 3, ruv.getY(i) * 3);
    const top = new THREE.Mesh(rg, M.woodDark); top.receiveShadow = true; add(top);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.045, 6, 40, Math.PI), M.woodDark); lip.rotation.x = Math.PI / 2; lip.rotation.z = Math.PI; lip.scale.set(1, 0.85, 1); lip.position.set(cx, 1.02, cz); add(lip);
    const emb = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62 * 0.7), new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, roughness: 0.5, color: '#e8dca0' })); emb.position.set(cx, 0.55, cz + 2.0 * 0.85 + 0.02); add(emb); }
  // back bar + shelves on the facade wall
  box(4.9, 0.95, 0.5, M.wood, cx, 0.475, 0.3); box(4.9, 0.05, 0.56, M.woodDark, cx, 0.97, 0.3);
  [1.75, 2.35].forEach((y) => box(3.6, 0.045, 0.28, M.woodDark, cx - 0.2, y, 0.3));
  // blackboard menu (arched) + niche for plants
  { const sh = new THREE.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(0.5, 0); sh.lineTo(0.5, 1.2); sh.absarc(0, 1.2, 0.5, 0, Math.PI, false); sh.closePath(); const bm = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: '#2b2a24', roughness: 1 })); bm.position.set(4.0, 1.95, 0.17); add(bm);
    const tx = textPlane(['منو', 'اسپرسو · کاپوچینو', 'لاته · چای', 'شکلات داغ'], { w: 0.85, size: 74, color: '#e8e0c4', align: 'center', lh: 1.6 }); tx.position.set(4.0, 2.55, 0.18); add(tx); }
  { const nsh = new THREE.Shape(); nsh.moveTo(-0.62, 0); nsh.lineTo(0.62, 0); nsh.lineTo(0.62, 1.15); nsh.absarc(0, 1.15, 0.62, 0, Math.PI, false); nsh.closePath(); const nich = new THREE.Mesh(new THREE.ShapeGeometry(nsh), new THREE.MeshStandardMaterial({ color: '#c9ad7d', roughness: 1 })); nich.position.set(8.0, 1.5, 0.17); add(nich);
    const fr = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 6, 24, Math.PI), M.wood); fr.position.set(8.0, 2.65, 0.19); add(fr); box(1.3, 0.05, 0.3, M.woodDark, 8.0, 2.15, 0.3); box(1.3, 0.05, 0.3, M.woodDark, 8.0, 1.65, 0.3); ctx.glowSprite(8.0, 2.4, 0.4, 1.8, 0.5); }
  // the pink dome
  { const d = new THREE.Mesh(new THREE.SphereGeometry(3.15, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), M.pink.clone()); d.material.side = THREE.DoubleSide; d.scale.set(1.12, 0.6, 0.86); d.position.set(cx + 0.3, 2.7, cz - 0.1); d.castShadow = true; add(d);
    ctx.pendant(5.0, 3.15, 1.0, 0.8); ctx.pendant(7.0, 3.15, 1.0, 0.8); ctx.pendant(6.0, 3.3, 1.4, 0.9); }
  ctx.col.fn((x, z, r) => { const dx = (x - cx) / 2.6, dz = (z - cz) / (2.5 * 0.85); return z > -0.1 && dx * dx + dz * dz < (1 + r / 2.0) * (1 + r / 2.0) * 0.92; });
  ctx.col.box(3.6, -0.2, 8.7, 0.9);

  // ---------------------------------------------------------------- hall
  const { x0, x1, z1, h } = HALL;
  const hallWall = (w, d, x, z, hole2) => ubox(w, h, d, M.plaster, x, h / 2, z);
  hallWall(0.3, 13, x0 - 0.15, -6.5); hallWall(0.3, 13, x1 + 0.15, -6.5);
  // back wall with the vine doorway (x = 3.6)
  { const door = archOutline(0.57, -0.1, 24).map((p) => new THREE.Vector2(p.x + 3.6, p.y)); const bw = wallWithHole(15, h, -0.1, door, 0.3, M.plaster, 0, 0, z1); add(bw); const bf = frameBand(door.map((p) => new THREE.Vector2(p.x - 3.6, p.y)), 0.14, 0.4, M.wood, -0.1); bf.position.set(3.6, 0, z1 - 0.1); add(bf); }
  // ceiling with a skylight, wooden beams
  { const cy = h; const seg = (w, d, x, z) => { const m = ubox(w, 0.2, d, M.plaster, x, cy + 0.1, z); m.material = M.plaster; };
    seg(15, 3.2, 0, -1.6); seg(15, 4.2, 0, -10.9); seg(4.8, 5.6, -5.1, -6.0); seg(4.8, 5.6, 5.1, -6.0);
    for (let i = 0; i < 6; i++) box(0.16, 0.2, 5.6, M.wood, -2.4 + i * 0.96, cy - 0.02, -6.0, 0, true); [-3.2, -8.8].forEach((z) => box(5.2, 0.2, 0.2, M.wood, 0, cy - 0.02, z)); }
  // wall copy + round niches with candles (inside, right of the arch) + round window
  const t2 = textPlane(['در باغ خودت قدم بزن.', 'هر کتاب، پنجره‌ای است', 'به دنیای درونت.'], { w: 2.6, size: 54 }); t2.position.set(-4.4, 2.7, -0.22); t2.rotation.y = Math.PI; add(t2);
  const t3 = textPlane(['هر کتاب،', 'آبرسانی‌ست به نهال', 'درونت.'], { w: 2.4, size: 54 }); t3.position.set(7.35, 2.5, -9.4); t3.rotation.y = -Math.PI / 2; add(t3);
  [[2.7, 1.55], [3.9, 2.75]].forEach(([x, y]) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 10, 28), M.wood); r.position.set(x, y, -0.27); r.rotation.y = Math.PI; add(r); const bk = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), new THREE.MeshStandardMaterial({ color: '#d9c492', roughness: 1 })); bk.position.set(x, y, -0.22); bk.rotation.y = Math.PI; add(bk); box(0.9, 0.05, 0.3, M.woodDark, x, y - 0.4, -0.38); ctx.glowSprite(x, y - 0.1, -0.4, 1.3, 0.55); });
  { const wx = x0 + 0.05, wy = 2.1, wz = -9.6; const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 10, 36), M.wood); ring.position.set(wx + 0.05, wy, wz); ring.rotation.y = Math.PI / 2; add(ring); const view = new THREE.Mesh(new THREE.CircleGeometry(0.82, 32), new THREE.MeshBasicMaterial({ map: ctx.gardenView })); view.position.set(wx + 0.02, wy, wz); view.rotation.y = Math.PI / 2; add(view); }
  // ---- sky seen through the skylight
  { const sky = new THREE.Mesh(new THREE.PlaneGeometry(5, 5.8), new THREE.MeshBasicMaterial({ color: '#ffeec8' })); sky.rotation.x = Math.PI / 2; sky.position.set(0, h + 0.9, -6); add(sky); }
  // wall base colliders: rooms are rectangles
  ctx.col.rect(-8.6, 0.45, 8.6, 10.6, 'courtyard'); ctx.col.rect(-1.05, -0.5, 1.05, 0.6, 'arch'); ctx.col.rect(x0 + 0.3, z1 + 0.4, x1 - 0.3, -0.1, 'hall');
  return { floor, facade };
}
