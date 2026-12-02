// Furniture, plants, small objects and every discoverable place. GLB props from the asset packs; what the packs lack
// (root-base tables, tree-root shelves, camera, envelope, book spines, ivy, stepping stones) is built here.
import * as THREE from 'three';
import { place, preload } from '../assets.js';
import { makeIvy, makeCurtain } from './foliage.js';
import { makeLeafTex, projectUV } from './mats.js';
import { SYMBOLIC_PLANTS } from '../config/content.js';

export const PHOTO_DIMS = [[640, 640], [1280, 853], [959, 1257], [960, 1280], [1159, 1280], [974, 1280], [1280, 712], [1124, 1280]];
export const MODELS = ['woodenchair_01', 'greenchair_01', 'armchair_01', 'ottoman_01', 'woodentable_01', 'woodentable_02', 'shelf_01', 'potted_plant_01', 'potted_plant_02', 'potted_plant_04', 'persian_rug', 'wicker_basket_01', 'wicker_basket_02', 'espresso_machine', 'vintage_electric_kettle', 'metal_jug', 'gramophone', 'ceramic_vase_01', 'ceramic_vase_02', 'ceramic_vase_03', 'ceramic_vase_04', 'ceramic_pot', 'lantern_01', 'vintage_oil_lamp', 'brass_candleholders', 'wooden_candlestick', 'tree_small_02', 'tree_small_lite', 'calathea_orbifolia_01', 'anthurium_botany_01', 'fern_02', 'pachira_aquatica_01', 'shrub_01', 'shrub_02', 'shrub_03', 'shrub_04', 'humming_bird', 'book_encyclopedia_set_01', 'coffee_mug', 'hanging_picture_frame_01', 'hanging_picture_frame_02', 'hanging_picture_frame_03', 'fifi_cat'];

export async function furnish(ctx) {
  const { root, hidden: G, mats: M, rnd } = ctx; const col = ctx.col; const R = root;
  await preload(MODELS);
  const jobs = []; const tl = new THREE.TextureLoader();
  const shadow = (o, on = true) => o.traverse((m) => { if (m.isMesh) { m.castShadow = on; m.receiveShadow = true; } });
  /** put a GLB: scaled to a target height/width, optionally with a collider (circle radius, or false) */
  const put = (name, o = {}) => { const p = place(o.parent || R, name, o).then((g) => { if (!g) return null; shadow(g, o.shadow !== false); if (o.col !== false) { const s = g.userData.size; const r = typeof o.col === 'number' ? o.col : Math.min(0.55, Math.max(s.x, s.z) / 2 * 0.85); if (r > 0.08 && !o.parent) col.circle(o.x, o.z, r); } return g; }); jobs.push(p); return p; };
  const box = (w, h, d, mat, x, y, z, parent = R, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const tube = (pts, r, mat, parent = R, seg = 24) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 7, false), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const V = (x, y, z) => [x, y, z];

  // ================================================================ root-base round table + chairs (reference: round tables on tree roots)
  function rootTable(x, z, { r = 0.58, h = 0.76, chairs = 3, a0 = 0, cushion = '#d9a6a0', parent = R } = {}) {
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 36), M.wood); top.position.y = h; top.castShadow = top.receiveShadow = true; g.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 36), M.woodDark); rim.rotation.x = Math.PI / 2; rim.position.y = h + 0.02; g.add(rim);
    const col0 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, h - 0.1, 10), M.wood); col0.position.y = (h - 0.1) / 2 + 0.05; col0.castShadow = true; g.add(col0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + rnd() * 0.4, L = 0.55 + rnd() * 0.2; tube([V(0.05 * Math.cos(a), 0.55, 0.05 * Math.sin(a)), V(0.2 * Math.cos(a), 0.22, 0.2 * Math.sin(a)), V(L * 0.8 * Math.cos(a), 0.05, L * 0.8 * Math.sin(a)), V(L * Math.cos(a), -0.01, L * Math.sin(a))], 0.032, M.wood, g, 14); }
    col.circle(x, z, r + 0.02);
    for (let i = 0; i < chairs; i++) { const a = a0 + (i / chairs) * 6.283, d = r + 0.36; const cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d; put('woodenchair_01', { x: cx, z: cz, h: 0.86, ry: Math.atan2(x - cx, z - cz), col: 0.24, tint: '#f1d6c0' }); }
    return g;
  }

  // ================================================================ book spines (one InstancedMesh per shelf)
  const BOOK = ['#6f8a4b', '#9fb26b', '#d9a6a0', '#efe3c4', '#8a5f3a', '#b9a15a', '#5e7a3e', '#c98f8d', '#e5d7b0', '#4d5b3a'];
  function books(parent, rows, seed = 1) { // rows: [{x0,x1,y,z,ry}] in the parent's local frame
    const n = rows.reduce((a, r) => a + Math.floor((r.x1 - r.x0) / 0.05), 0) + 8; const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.85 }), n); let i = 0, s = seed;
    const rr = () => (s = (s * 16807) % 2147483647) / 2147483647; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
    rows.forEach((r) => { let x = r.x0 + 0.02; while (x < r.x1 - 0.06 && i < n) { if (rr() < 0.07) { x += 0.1 + rr() * 0.12; continue; } const w = 0.032 + rr() * 0.04, h = 0.17 + rr() * 0.1, d = 0.16 + rr() * 0.05; const lean = rr() < 0.05 ? 0.25 : 0; p.set(x + w / 2, r.y + h / 2, r.z); q.setFromEuler(new THREE.Euler(0, 0, lean)); sc.set(w, h, d); m.compose(p, q, sc); im.setMatrixAt(i, m); im.setColorAt(i++, c.set(BOOK[(rr() * BOOK.length) | 0]).multiplyScalar(0.85 + rr() * 0.25)); x += w + 0.004; } });
    im.count = i; im.castShadow = true; parent.add(im); return im;
  }

  // ================================================================ tree-root bookshelf (reference: shelf grown from a tree trunk and roots)
  function rootShelf(x, z, ry, w = 3.0, h = 3.1, seed = 3) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; R.add(g);
    for (const s of [-1, 1]) { tube([V(s * (w / 2 + 0.35), -0.02, 0.5), V(s * (w / 2 + 0.12), 0.18, 0.28), V(s * (w / 2 + 0.02), 0.9, 0.12), V(s * (w / 2 - 0.05), 2.0, 0.1), V(s * (w * 0.32), h - 0.25, 0.1), V(s * (w * 0.1), h + 0.02, 0.1)], 0.085, M.wood, g, 36); tube([V(s * (w / 2 + 0.05), 0.5, 0.15), V(s * (w / 2 + 0.5), 0.12, 0.55), V(s * (w / 2 + 0.95), -0.01, 0.9)], 0.045, M.wood, g, 16); }
    const lv = [0.42, 1.06, 1.7, 2.34]; const rows = []; lv.forEach((y, i) => { const ww = w - 0.12 - i * 0.18; box(ww, 0.045, 0.3, M.woodDark, 0, y, 0.2, g); rows.push({ x0: -ww / 2 + 0.05, x1: ww / 2 - 0.05, y: y + 0.0225, z: 0.2 }); });
    box(w - 0.1, 0.05, 0.04, M.woodDark, 0, 0.03, 0.04, g); box(w, h - 0.1, 0.05, ctx.mats.plasterDeep, 0, (h - 0.1) / 2, 0.02, g);
    books(g, rows, seed); return g;
  }
  const shelfZ = -3.4, shelfX = -7.22;
  const shelf = rootShelf(shelfX, shelfZ, Math.PI / 2, 3.0, 3.1); col.box(shelfX - 0.2, shelfZ - 1.9, shelfX + 0.75, shelfZ + 1.9);
  // The Alchemist: a book that stands out on the second shelf (gold cover, tappable, halo)
  const AB = { x: shelfX + 0.22, y: 1.06 + 0.12 + 0.045, z: shelfZ + 0.3 };
  { const cv = document.createElement('canvas'); cv.width = 400; cv.height = 600; const c = cv.getContext('2d'); c.fillStyle = '#efe6cf'; c.fillRect(0, 0, 400, 600); c.strokeStyle = '#a9904e'; c.lineWidth = 3; c.strokeRect(22, 22, 356, 556); c.strokeStyle = '#c9a85a'; c.beginPath(); for (let a = 0; a < 18; a += 0.05) { const r = 8 + a * 7, x = 200 + Math.cos(a) * r, y = 200 + Math.sin(a) * r; a ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); for (let i = 0; i < 16; i++) { c.save(); c.translate(200, 200); c.rotate((i / 16) * 6.28); c.beginPath(); c.moveTo(0, -150); c.lineTo(0, -178); c.stroke(); c.restore(); }
    c.fillStyle = '#7a6208'; c.font = '700 84px Vazirmatn, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText('کیمیاگر', 200, 460); ctx.alchemistCoverCanvas = cv; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }); const b = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), mat); b.position.set(AB.x + 0.17, AB.y + 0.15, AB.z); b.rotation.y = Math.PI / 2; b.rotation.z = -0.12; R.add(b);
    const spine = box(0.05, 0.3, 0.2, M.matte('#d9c186'), AB.x, AB.y + 0.15, AB.z + 0.0, R); spine.rotation.z = -0.12; ctx.hit(AB.x + 0.1, AB.y + 0.16, AB.z, 0.2, 'alchemist', 'reading'); }
  // other books: small tappable messages
  [[0.42, shelfZ + 0.9], [1.7, shelfZ - 0.5], [2.34, shelfZ + 0.35], [0.42, shelfZ - 0.9]].forEach(([y, z], i) => ctx.hit(shelfX + 0.25, y + 0.15, z, 0.14, `book:${i}`, 'reading', true));
  // armchair, ottoman, rug, lamp, side table
  put('persian_rug', { x: -5.2, y: 0.012, z: -3.4, s: 0.68, ry: Math.PI / 2, col: false, shadow: false });
  put('armchair_01', { x: -5.35, z: -3.6, h: 1.0, ry: -Math.PI / 2 + 0.4, tint: '#e9edc6', col: 0.6 });
  put('ottoman_01', { x: -4.2, z: -2.6, h: 0.42, ry: 0.5, col: 0.4 });
  put('woodentable_02', { x: -5.0, z: -5.1, h: 0.56, col: 0.3 }).then((t) => { if (t) { put('vintage_oil_lamp', { x: -5.0, y: 0.56, z: -5.1, h: 0.48, col: false }); ctx.glowSprite(-5.0, 0.96, -5.1, 1.1, 0.5); } });
  put('wicker_basket_02', { x: -6.3, z: -1.35, h: 0.3, ry: 0.4, col: 0.28 }); put('book_encyclopedia_set_01', { x: -4.2, y: 0.42, z: -2.6, w: 0.34, ry: 0.5, col: false });

  // ================================================================ hall tables
  rootTable(-2.9, -2.6, { chairs: 3, a0: 0.4 }); rootTable(2.9, -3.2, { chairs: 3, a0: 2.2 }); rootTable(-3.2, -7.6, { chairs: 3, a0: 1.2, cushion: '#a9b36b' }); rootTable(3.0, -8.0, { chairs: 2, a0: 3.7 });
  [[-2.9, -2.6, 0], [2.9, -3.2, 1], [-3.2, -7.6, 2]].forEach(([x, z, i]) => { put(`ceramic_vase_0${i + 1}`, { x: x + 0.12, y: 0.78, z: z + 0.15, h: 0.24 + i * 0.03, col: false }); ctx.candle(x - 0.2, 0.78, z - 0.08); });
  put('lantern_01', { x: 3.0, y: 0.78, z: -8.0, h: 0.3, col: false }); ctx.glowSprite(3.0, 0.95, -8.0, 0.9, 0.5);
  // long root table by the right wall + gallery wall above it
  put('woodentable_01', { x: 6.0, z: -5.6, w: 2.4, ry: Math.PI / 2, col: 'b' }).then((t) => { if (t) col.box(5.5, -6.9, 6.6, -4.3); });
  [-4.7, -5.6, -6.5].forEach((z) => put('woodenchair_01', { x: 5.15, z, h: 0.86, ry: -Math.PI / 2 - 0.1 + (z % 2) * 0.1, col: 0.24, tint: '#f1d6c0' })); put('woodenchair_01', { x: 7.0, z: -5.6 + 0, h: 0.0001, col: false });

  // ================================================================ central tree (living tree of the café)
  put('tree_small_02', { x: 0, z: -6.0, h: 4.35, ry: 0.6, col: 0.55 });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + 0.3, L = 1.2 + rnd() * 0.9; tube([V(0.12 * Math.cos(a), 0.5, -6 + 0.12 * Math.sin(a)), V(0.4 * Math.cos(a), 0.12, -6 + 0.4 * Math.sin(a)), V(L * 0.7 * Math.cos(a), 0.03, -6 + L * 0.7 * Math.sin(a)), V(L * Math.cos(a), -0.02, -6 + L * Math.sin(a))], 0.07, M.wood, R, 18); }

  // ================================================================ personal table by the round window
  const PT = { x: -5.75, z: -9.6 };
  rootTable(PT.x, PT.z, { chairs: 2, a0: -0.4, r: 0.55 });
  put('coffee_mug', { x: PT.x + 0.22, y: 0.785, z: PT.z + 0.1, h: 0.085, col: false }); ctx.candle(PT.x - 0.18, 0.785, PT.z + 0.22, R, 0.1); put('potted_plant_04', { x: PT.x + 0.05, y: 0.785, z: PT.z - 0.28, h: 0.2, col: false });
  { const nb = new THREE.Group(); nb.position.set(PT.x - 0.04, 0.8, PT.z - 0.05); nb.rotation.y = 0.35; R.add(nb); const cover = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.015, 0.26), M.matte('#6f8a4b')); nb.add(cover); const pg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.23), M.paper); pg.position.set(-0.088, 0.012, 0); nb.add(pg); const pg2 = pg.clone(); pg2.position.x = 0.088; nb.add(pg2);
    ctx.hit(PT.x - 0.04, 0.86, PT.z - 0.05, 0.24, 'notebook', 'personal'); ctx.glowSprite(PT.x, 0.9, PT.z, 0.9, 0.3); }
  put('brass_candleholders', { x: -6.9, z: -11.7, h: 0.7, ry: 0.8, col: 0.3 });

  // ================================================================ art corner (desk, sketchbook, paints, finished drawings)
  const AD = { x: -4.6, z: -12.1 };
  put('woodentable_01', { x: AD.x, z: AD.z, w: 1.9, col: 'b' }).then((t) => { if (t) col.box(AD.x - 0.95, AD.z - 0.4, AD.x + 0.95, AD.z + 0.4); });
  put('woodenchair_01', { x: AD.x, z: AD.z + 0.95, h: 0.86, ry: Math.PI, col: 0.25, tint: '#f1d6c0' });
  { const sk = new THREE.Group(); sk.position.set(AD.x - 0.1, 0.8, AD.z + 0.02); sk.rotation.y = -0.2; R.add(sk); sk.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.25), M.matte('#b9a15a'))); const pg = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.012, 0.22), M.paper); pg.position.y = 0.016; sk.add(pg);
    [['#c98f8d', -0.5], ['#6f8a4b', -0.3], ['#b9a15a', -0.1]].forEach(([c, r], i) => { const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6), M.matte(c)); pc.rotation.z = Math.PI / 2; pc.rotation.y = r; pc.position.set(0.28, 0.012, -0.08 + i * 0.05); sk.add(pc); }); ctx.hit(AD.x - 0.1, 0.9, AD.z + 0.02, 0.26, 'sketchbook', 'art'); }
  put('ceramic_vase_04', { x: AD.x + 0.7, y: 0.78, z: AD.z - 0.1, h: 0.2, col: false });
  put('shelf_01', { x: -2.0, z: -12.7, h: 2.0, tint: '#c9d29a', col: 'b' }).then((s) => { if (s) col.box(-2.6, -13.0, -1.4, -12.3); });

  // ================================================================ photo corner
  const PC = { x: 6.2, z: -11.9 };
  put('woodentable_01', { x: PC.x, z: PC.z, w: 1.5, col: 'b' }).then((t) => { if (t) col.box(PC.x - 0.75, PC.z - 0.4, PC.x + 0.75, PC.z + 0.4); });
  put('woodenchair_01', { x: PC.x, z: PC.z + 0.95, h: 0.86, ry: Math.PI, col: 0.25, tint: '#f1d6c0' });
  { const cam = new THREE.Group(); cam.position.set(PC.x - 0.2, 0.8, PC.z + 0.05); cam.rotation.y = 0.5; R.add(cam); const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.07), M.matte('#2b2a26')); body.position.y = 0.05; cam.add(body); const top = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.07), M.matte('#b9b4a4')); top.position.y = 0.11; cam.add(top);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.06, 18), M.matte('#1b1b19')); lens.rotation.x = Math.PI / 2; lens.position.set(0, 0.052, 0.06); cam.add(lens); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), new THREE.MeshStandardMaterial({ color: '#3a4a5a', metalness: 0.9, roughness: 0.1 })); gl.position.set(0, 0.052, 0.091); cam.add(gl);
    ctx.hit(PC.x - 0.2, 0.9, PC.z + 0.05, 0.22, 'camera', 'photo'); }
  put('potted_plant_02', { x: 7.0, z: -12.3, h: 1.0, col: 0.3 });
  // framed photographs on the right wall (the supplied pictures), cropped to the frame
  const framePlan = [[1, 'hanging_picture_frame_02', 1.5], [0, 'hanging_picture_frame_03', 0.76], [2, 'hanging_picture_frame_03', 0.76], [3, 'hanging_picture_frame_03', 0.76], [4, 'hanging_picture_frame_01', 0.7], [5, 'hanging_picture_frame_03', 0.76], [6, 'hanging_picture_frame_02', 1.5], [7, 'hanging_picture_frame_01', 0.7]];
  const slots = [[-2.6, 2.35], [-3.55, 2.3], [-4.45, 2.3], [-5.35, 2.3], [-2.9, 1.45], [-3.85, 1.4], [-4.85, 1.45], [-5.9, 1.5]];
  framePlan.forEach(([pi, model, fa], i) => { const [zz, yy] = slots[i]; const p = place(R, model, { x: 7.46, y: yy - 0.25, z: zz, ry: -Math.PI / 2, h: model.endsWith('02') ? 0.42 : 0.55 }).then((g) => { if (!g) return; const [pw, ph] = PHOTO_DIMS[pi]; const pa = pw / ph; const tex = tl.load(`${import.meta.env.BASE_URL}assets/images/photo-${pi + 1}-t.jpg`); tex.colorSpace = THREE.SRGBColorSpace;
      if (pa > fa) { tex.repeat.set(fa / pa, 1); tex.offset.set((1 - fa / pa) / 2, 0); } else { tex.repeat.set(1, pa / fa); tex.offset.set(0, (1 - pa / fa) / 2); }
      g.traverse((m) => { if (m.isMesh && /artwork/i.test(m.material.name)) { m.material = m.material.clone(); m.material.map = tex; m.material.color.set('#ffffff'); m.material.needsUpdate = true; } }); shadow(g); ctx.hit(7.3, yy, zz, 0.3, `photo:${pi}`, 'photo', i === 0); }); jobs.push(p); });

  // ================================================================ indoor garden (beds, stepping stones, bench, water, seed)
  const stone = new THREE.MeshStandardMaterial({ color: '#b6ad98', roughness: 0.95 }); [[0.1, -1.2], [-0.2, -2.2], [-0.5, -3.1], [-0.9, -4.1], [-1.1, -5.0], [-0.9, -7.0], [-0.5, -8.0], [-0.1, -9.1], [0.2, -10.1], [0.5, -11.0]].forEach(([x, z], i) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.34 + (i % 3) * 0.04, 0.37, 0.05, 9), stone); s.position.set(x, 0.026, z); s.rotation.y = i; s.receiveShadow = true; R.add(s); });
  const beds = [[-1.7, -10.9, 1.15], [2.0, -10.2, 0.9], [-0.7, -12.1, 0.7]];
  beds.forEach(([x, z, r], i) => { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 8, 28), stone); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.1, z); R.add(ring); const soil = new THREE.Mesh(new THREE.CircleGeometry(r, 24), M.matte('#4a3a2a')); soil.rotation.x = -Math.PI / 2; soil.position.set(x, 0.07, z); R.add(soil); col.circle(x, z, r + 0.15);
    ['calathea_orbifolia_01', 'anthurium_botany_01', 'fern_02', 'calathea_orbifolia_01'].forEach((n, k) => { const a = k * 1.7 + i * 2; put(n, { x: x + Math.cos(a) * r * 0.42, y: 0.08, z: z + Math.sin(a) * r * 0.42, part: (i + k) % 3, s: 1.5 + (k % 2) * 0.5, ry: a * 2, col: false }); }); });
  [[-1.7, -10.9, 'garden:0'], [2.0, -10.2, 'garden:1'], [-0.7, -12.1, 'garden:2']].forEach(([x, z, id]) => ctx.hit(x, 0.7, z, 0.4, id, 'garden', true));
  { const g = new THREE.Group(); g.position.set(0.5, 0, -12.15); R.add(g); box(1.4, 0.06, 0.4, M.wood, 0, 0.42, 0, g); box(1.4, 0.35, 0.06, M.wood, 0, 0.62, -0.18, g); [-0.6, 0.6].forEach((dx) => box(0.07, 0.42, 0.36, M.woodDark, dx, 0.21, 0, g)); col.box(-0.25, -12.45, 1.25, -11.85); }
  { const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.4, 20), stone); wb.position.set(-1.4, 0.2, -8.5); wb.castShadow = true; R.add(wb); const wt = new THREE.Mesh(new THREE.CircleGeometry(0.43, 24), new THREE.MeshStandardMaterial({ color: '#6fa8a0', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85 })); wt.rotation.x = -Math.PI / 2; wt.position.set(-1.4, 0.37, -8.5); R.add(wt); ctx.water = wt; col.circle(-1.4, -8.5, 0.6); ctx.hit(-1.4, 0.45, -8.5, 0.5, 'water', 'garden'); }
  { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.2, 14), M.matte('#b8733d')); pot.position.set(1.4, 0.1, -9.3); R.add(pot); col.circle(1.4, -9.3, 0.28);
    ctx.seedStages = [0, 1, 2, 3].map((st) => { const g = new THREE.Group(); g.position.set(1.4, 0.2, -9.3); g.visible = st === 0; R.add(g);
      if (st === 0) { const sd = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M.matte('#6b4a2a')); sd.scale.y = 0.6; sd.position.y = 0.01; g.add(sd); } else { const h = [0, 0.14, 0.32, 0.62][st]; const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, h, 6), M.matte('#6f8a4b')); stem.position.y = h / 2; g.add(stem); for (let i = 0; i < st * 2; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.1 + st * 0.03, 0.1 + st * 0.03), new THREE.MeshStandardMaterial({ map: ctx.leafTex ||= makeLeafTex(), alphaTest: 0.5, side: THREE.DoubleSide })); l.position.set(Math.cos(i * 2.4) * 0.05, h * (0.5 + 0.5 * (i / (st * 2))), Math.sin(i * 2.4) * 0.05); l.rotation.set(0.5, i * 2.4, 0.3); g.add(l); } } return g; });
    ctx.seedStages.forEach((g, i) => { g.visible = i === (ctx.stateSeed || 0); }); ctx.hit(1.4, 0.3, -9.3, 0.3, 'seed', 'garden'); }
  put('potted_plant_01', { x: -2.9, z: -12.4, h: 1.3, col: 0.3 }); put('potted_plant_01', { x: 1.9, z: -12.4, h: 1.15, ry: 2, col: 0.3 }); put('shrub_02', { x: -6.9, z: -6.8, h: 1.3, col: 0.3 }); put('potted_plant_02', { x: -6.8, z: -0.9, h: 1.0, col: 0.3 }); put('potted_plant_02', { x: 6.8, z: -0.9, h: 1.0, col: 0.3, ry: 1 });
  put('lantern_01', { x: 1.55, z: -0.95, h: 0.55, col: 0.2 }); ctx.glowSprite(1.55, 0.3, -0.95, 1.0, 0.5); put('lantern_01', { x: -1.55, z: -0.9, h: 0.5, col: 0.2, ry: 1 }); ctx.glowSprite(-1.55, 0.28, -0.9, 0.9, 0.5); [[1.8, -0.8], [1.35, -1.1], [-1.8, -0.8]].forEach(([x, z]) => ctx.candle(x, 0, z, R, 0.14));

  // ================================================================ courtyard (reference: tree on the wall, lanterns, plants, rug, stool)
  put('tree_small_lite', { x: -6.2, z: 0.85, h: 5.4, ry: 1.2, col: 0.35 }); put('tree_small_lite', { x: 7.8, z: 7.6, h: 4.2, ry: 2, col: 0.35 });
  [[-3.1, 0.7, 'potted_plant_01', 1.4], [-4.1, 0.9, 'shrub_01', 1.0], [-2.3, 0.6, 'potted_plant_02', 0.9], [3.2, 0.7, 'potted_plant_02', 1.0], [-7.6, 3.0, 'shrub_03', 1.2], [-8.0, 6.5, 'potted_plant_01', 1.6], [-7.2, 9.3, 'shrub_04', 1.3], [0, 10.2, 'shrub_02', 1.5], [3.5, 10.3, 'potted_plant_01', 1.5], [-3.6, 10.3, 'shrub_01', 1.2]].forEach(([x, z, n, h], i) => put(n, { x, z, h, ry: i * 1.3, col: 0.3 }));
  put('lantern_01', { x: -1.9, z: 0.8, h: 0.7, col: 0.2 }); ctx.glowSprite(-1.9, 0.35, 0.8, 1.2, 0.55); put('lantern_01', { x: 2.0, z: 0.75, h: 0.5, col: 0.2, ry: 2 }); ctx.glowSprite(2.0, 0.26, 0.75, 1.0, 0.5); [[-1.6, 0.9], [-1.35, 0.7], [2.3, 0.9], [2.55, 0.65], [-2.2, 1.1]].forEach(([x, z]) => ctx.candle(x, 0, z, R, 0.16));
  { const rg = new THREE.Mesh(new THREE.CircleGeometry(1.3, 36), new THREE.MeshStandardMaterial({ color: '#d9a6a0', roughness: 1 })); rg.rotation.x = -Math.PI / 2; rg.position.set(3.6, 0.012, 3.2); R.add(rg); const rg2 = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 36), M.matte('#efe0c6')); rg2.rotation.x = -Math.PI / 2; rg2.position.set(3.6, 0.016, 3.2); R.add(rg2); }
  { const st = new THREE.Group(); st.position.set(3.7, 0, 2.3); R.add(st); const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20), M.wood); seat.position.y = 0.72; st.add(seat); [0, 1, 2, 3].forEach((i) => { const a = i * 1.57 + 0.7; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.72, 6), M.woodDark); l.position.set(Math.cos(a) * 0.15, 0.36, Math.sin(a) * 0.15); st.add(l); }); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 18), M.woodDark); ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; st.add(ring); col.circle(3.7, 2.3, 0.28); }
  // back bar objects
  put('espresso_machine', { x: 6.3, y: 0.98, z: 0.3, h: 0.42, ry: 0, col: false }); put('vintage_electric_kettle', { x: 7.4, y: 0.98, z: 0.3, h: 0.26, ry: 0.4, col: false }); put('metal_jug', { x: 5.2, y: 0.98, z: 0.3, h: 0.28, col: false }); put('gramophone', { x: 4.4, y: 0.98, z: 0.32, h: 0.46, ry: 0.3, col: false }); put('wicker_basket_01', { x: 7.9, y: 0.98, z: 0.35, h: 0.2, col: false });
  [[4.9, 2.0], [5.6, 2.05], [6.3, 2.07], [7.4, 1.95]].forEach(([x, y], i) => put(i % 2 ? 'ceramic_vase_01' : 'ceramic_pot', { x: x - 0.9 + (i * 0.5), y: i < 2 ? 1.78 : 2.38, z: 0.3, h: 0.18, col: false }));
  // symbolic plant shop on the courtyard's right wall: an arched niche shelf, six plants with meanings
  { const px = 8.82; box(0.3, 0.06, 4.2, M.woodDark, px - 0.1, 0.82, 6.2); box(0.3, 0.06, 4.2, M.woodDark, px - 0.1, 1.62, 6.2); box(0.12, 1.7, 4.3, M.pink, px + 0.05, 0.85, 6.2); col.box(8.3, 4.0, 8.8, 8.4);
    const t = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 8, 32, Math.PI), M.wood); t.rotation.y = -Math.PI / 2; t.position.set(px - 0.05, 1.7, 6.2); R.add(t);
    const plants = ['potted_plant_04', 'potted_plant_02', 'potted_plant_04', 'ceramic_pot', 'potted_plant_04', 'potted_plant_02'];
    SYMBOLIC_PLANTS.slice(0, 6).forEach((p, i) => { const z = 4.6 + (i % 3) * 1.55, y = i < 3 ? 0.85 : 1.65; put(plants[i], { x: px - 0.12, y, z, h: i % 3 === 1 ? 0.55 : 0.4, ry: i, col: false }); ctx.hit(px - 0.15, y + 0.28, z, 0.28, `plant:${p.id}`, 'shop'); }); ctx.glowSprite(px - 0.3, 1.9, 6.2, 3.2, 0.25); }

  // ================================================================ ivy over the walls (instanced) and the curtain of vines
  const ivy = makeIvy(5200, rnd); const skipArch = (x, y, z) => Math.abs(x) < 1.7 && y < 4.2;
  ivy.wall(-3.2, 4.4, 0.18, 'z', 1, 8, 3.2, 250, 0.2, 0.42, skipArch); ivy.wall(5.0, 5.7, 0.18, 'z', 1, 8, 2.8, 260, 0.2, 0.42, (x, y, z) => skipArch(x, y, z) || (x > 3.0 && y < 4.0)); ivy.wall(0, 6.7, 0.18, 'z', 1, 18, 1.4, 160, 0.2, 0.4);
  ivy.wall(-8.85, 2.8, 5.5, 'x', 1, 10, 4.0, 150, 0.22, 0.5); ivy.wall(0, 3.3, 10.85, 'z', -1, 17, 3.2, 200, 0.22, 0.5);
  ivy.wall(-7.4, 3.5, -6.5, 'x', 1, 13, 2.2, 110, 0.18, 0.4, (x, y, z) => Math.abs(z - shelfZ) < 1.7 && y < 3.2); ivy.wall(7.4, 3.6, -6.5, 'x', -1, 13, 1.6, 90, 0.18, 0.4); ivy.wall(-3, 3.6, -12.8, 'z', 1, 12, 1.7, 100, 0.18, 0.38);
  const skyBeam = (n) => { for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 4.6, z = -3.4 - rnd() * 5.2; ivy.add(x, 4.35 - rnd() * 0.6, z, 0.2 + rnd() * 0.2, rnd() * 6, Math.PI / 2 + (rnd() - 0.5), rnd() * 0.6); } }; skyBeam(130);
  R.add(ivy.done());
  const curtain = makeCurtain(3.6, 2.35, -12.86, rnd, ivy.mesh.material); R.add(curtain.group); ctx.curtain = curtain;
  ctx.hit(3.6, 1.3, -12.45, 1.25, 'vines', 'garden', true);

  // ================================================================ hidden garden (behind the vines)
  { const gnd = new THREE.Mesh(projectUV(new THREE.PlaneGeometry(12.5, 7.2).rotateX(-Math.PI / 2), 2.0), M.ground); gnd.position.set(0, 0.005, -16.55); gnd.receiveShadow = true; G.add(gnd);
    const wall = (w, d, x, z) => { const g = projectUV(new THREE.BoxGeometry(w, 4.2, d), 1.8); g.translate(x, 2.1, z); const m = new THREE.Mesh(g, M.moss); m.receiveShadow = true; G.add(m); }; wall(0.3, 7.2, -6.2, -16.55); wall(0.3, 7.2, 6.2, -16.55); wall(12.7, 0.3, 0, -20.2);
    const gi = makeIvy(900, rnd); gi.wall(0, 2.3, -20.02, 'z', 1, 12, 3.8, 260, 0.25, 0.55); gi.wall(-6.04, 2.3, -16.55, 'x', 1, 7, 3.8, 190, 0.25, 0.55); gi.wall(6.04, 2.3, -16.55, 'x', -1, 7, 3.8, 190, 0.25, 0.55); G.add(gi.done());
    put('tree_small_02', { parent: G, x: 0.9, z: -18.0, h: 3.9, ry: 1, col: false }); col.circle(0.9, -18.0, 0.4);
    [[-5.2, -15.0], [-5.2, -18.2], [5.25, -15.0], [5.25, -18.2]].forEach(([x, z], i) => { box(0.8, 0.5, 2.0, M.wood, x, 0.25, z, G); col.box(x - 0.45, z - 1.05, x + 0.45, z + 1.05); put('pachira_aquatica_01', { parent: G, x, y: 0.5, z, part: [i, i + 4], h: 1.7 + (i % 2) * 0.4, ry: i * 1.3, col: false }); });
    [[-2.2, -19.5], [2.6, -19.5]].forEach(([x, z], i) => { box(1.8, 0.45, 0.7, M.wood, x, 0.22, z, G); col.box(x - 0.95, z - 0.4, x + 0.95, z + 0.4); put(i ? 'anthurium_botany_01' : 'calathea_orbifolia_01', { parent: G, x, y: 0.45, z, part: 0, s: 3.2, ry: 1, col: false }); });
    [[1.7, -14.3], [5.4, -16.3], [1.2, -19.0], [-4.0, -14.2], [-3.6, -17.8]].forEach(([x, z], i) => { put(i % 2 ? 'fern_02' : 'shrub_02', { parent: G, x, z, part: i % 2 ? i : undefined, s: i % 2 ? 2.6 : undefined, h: i % 2 ? undefined : 1.2, col: false }); col.circle(x, z, 0.3); });
    // stepping stones, bench, lantern
    [[3.6, -13.7], [3.3, -14.6], [2.8, -15.5], [2.9, -16.4], [3.3, -17.2]].forEach(([x, z], i) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.36, 0.05, 9), stone); s.position.set(x, 0.03, z); s.rotation.y = i * 1.3; s.receiveShadow = true; G.add(s); });
    const bench = new THREE.Group(); bench.position.set(3.0, 0, -16.9); G.add(bench); box(1.4, 0.06, 0.42, M.wood, 0, 0.42, 0, bench); box(1.4, 0.4, 0.06, M.wood, 0, 0.66, -0.2, bench); [-0.6, 0.6].forEach((dx) => box(0.07, 0.42, 0.38, M.woodDark, dx, 0.21, 0, bench)); col.box(2.25, -17.2, 3.75, -16.6);
    put('lantern_01', { parent: G, x: 4.7, z: -15.6, h: 0.7, col: false }); ctx.glowSprite(4.7, 0.35, -15.6, 1.2, 0.5, '#ffd48a', G); put('brass_candleholders', { parent: G, x: 4.95, z: -13.9, h: 0.75, ry: -0.6, col: false }); ctx.glowSprite(4.95, 0.75, -13.9, 1.3, 0.5, '#ffd48a', G);
    // the envelope: an old, slightly worn envelope resting on the bench (not a button)
    { const env = new THREE.Group(); env.position.set(2.85, 0.47, -16.88); env.rotation.set(0, 0.5, 0); G.add(env); const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.17), M.matte('#d9c9a2')); env.add(body);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.085, 3), M.matte('#cdb98d')); fl.rotation.set(Math.PI / 2, 0, Math.PI); fl.scale.set(1, 1, 0.12); fl.position.set(0, 0.009, -0.045); fl.rotation.x = -Math.PI / 2; env.add(fl); const seal = new THREE.Mesh(new THREE.CircleGeometry(0.014, 12), M.matte('#8a3b2c')); seal.rotation.x = -Math.PI / 2; seal.position.set(0, 0.016, -0.005); env.add(seal);
      ctx.hit(2.85, 0.55, -16.88, 0.22, 'envelope', 'hidden'); }
    put('humming_bird', { parent: G, x: 4.0, y: 1.5, z: -16.3, s: 3.2, ry: 2, col: false }).then((b) => { ctx.bird = b; });
  }
  await Promise.all(jobs);

  // ---- Fifi (cat model, markings painted from the supplied photograph)
  // close-up camera poses for the objects that open an overlay (computed from where the objects actually are)
  ctx.close = { alchemist: { pos: [AB.x + 1.15, AB.y + 0.35, AB.z], look: [AB.x, AB.y + 0.15, AB.z] }, notebook: { pos: [PT.x + 0.15, 1.45, PT.z + 0.7], look: [PT.x - 0.04, 0.8, PT.z - 0.05] }, sketchbook: { pos: [AD.x + 0.1, 1.45, AD.z + 0.8], look: [AD.x - 0.1, 0.8, AD.z + 0.02] }, envelope: { pos: [3.1, 1.0, -15.9], look: [2.85, 0.47, -16.88] } };
  return ctx;
}
