import './styles.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { buildWorld } from './world/world.js';
import { PHOTO_DIMS } from './world/furnish.js';
import { createFifi } from './characters/fifi.js';
import { Walker } from './nav.js';
import { AudioEngine } from './audio/engine.js';
import { AREAS, FIFI, MENU, OTHER_BOOKS, GARDEN_MESSAGES, SYMBOLIC_PLANTS, ALCHEMIST } from './config/content.js';
import { state, set, discover } from './state/store.js';
import { createOrder, orderStatus, remainingMs, announce, collect, formatRemaining } from './state/order.js';
import * as UI from './ui/ui.js';

const q = new URLSearchParams(location.search); const DEBUG = q.has('debug');
const $ = (s) => document.querySelector(s); const BASE = import.meta.env.BASE_URL;
const PHOTOS = PHOTO_DIMS.map((_, i) => `${BASE}assets/images/photo-${i + 1}.jpg`);

/** The area follows from where the visitor stands (pure function of position). */
export function areaAt(x, z, hiddenOpen) {
  if (z < -13.1) return hiddenOpen ? 'hidden' : 'hall';
  if (z > -0.2) { if (x > 7.0 && z > 3.2) return 'shop'; if (x > 3.2 && z < 4.6) return 'counter'; return 'entrance'; }
  if (x < -3.3 && z > -6.6) return 'reading'; if (x < -4.0 && z < -8.0 && z > -11.0) return 'personal';
  if (x < -2.4 && z < -11.0) return 'art'; if (x > 4.6 && z < -10.4) return 'photo'; if (z < -7.4 && Math.abs(x) < 3.4) return 'garden'; return 'hall';
}

async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load('400 20px Vazirmatn'), document.fonts.load('700 60px Vazirmatn')]), new Promise((r) => setTimeout(r, 2500))]); } catch { /* fallback font is acceptable */ }
  const canvas = $('#c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); { const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#cfd6ae'); gr.addColorStop(0.55, '#f1dfb0'); gr.addColorStop(1, '#f7e6bf'); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; } scene.fog = new THREE.Fog('#ead9b0', 28, 64);
  { const pm = new THREE.PMREMGenerator(renderer); let env = null; try { const hdr = await new RGBELoader().loadAsync(`${BASE}assets/tex/greenhouse.hdr`); hdr.mapping = THREE.EquirectangularReflectionMapping; env = pm.fromEquirectangular(hdr).texture; } catch (e) { console.warn('hdr', e); env = pm.fromScene(new RoomEnvironment(), 0.04).texture; } scene.environment = env; scene.environmentIntensity = 0.55; pm.dispose(); }
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 90);
  const ctx = await buildWorld(scene);
  const fifi = createFifi(); const FIFI_POS = [5.55, 1.03, 1.62]; fifi.group.position.set(...FIFI_POS); fifi.group.rotation.y = 0; ctx.root.add(fifi.group); ctx.hit(FIFI_POS[0], 1.28, FIFI_POS[2], 0.42, 'fifi', 'counter');
  const audio = new AudioEngine(state.audio);
  // hidden garden: doorway + garden are walkable only after the vines are opened
  const hid = [ctx.col.rect(2.75, -13.7, 4.45, -12.3, 'vine-door'), ctx.col.rect(-5.85, -19.85, 5.85, -13.2, 'hidden')]; hid.forEach((r) => { r.on = false; });
  const setHidden = (on) => hid.forEach((r) => { r.on = on; });
  const envHit = ctx.hits.find((h) => h.userData.id === 'envelope'); const vinesHit = ctx.hits.find((h) => h.userData.id === 'vines'); if (envHit && !state.hiddenOpen) envHit.userData.off = true;

  // ---------------- quality (adaptive, automatic)
  const TIERS = [{ pr: 1, lights: 1, sh: 0 }, { pr: 1.5, lights: 3, sh: 1024 }, { pr: 2, lights: 5, sh: 2048 }];
  let tier = (navigator.maxTouchPoints > 0 ? 1 : 2); if ((navigator.hardwareConcurrency || 8) <= 4) tier = Math.min(tier, 1);
  if (q.has('q')) tier = +q.get('q');
  const order = ['counter', 'hall', 'reading', 'window', 'hidden'];
  function applyTier() { const t = TIERS[tier]; renderer.setPixelRatio(Math.min(devicePixelRatio, t.pr)); order.forEach((n, i) => { if (ctx.lights[n]) ctx.lights[n].visible = i < t.lights; });
    const sun = ctx.sun; sun.castShadow = t.sh > 0; if (t.sh && sun.shadow.mapSize.x !== t.sh) { sun.shadow.mapSize.set(t.sh, t.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); }
  const rig = new Walker(camera, canvas, { onTap: (x, y) => tap(x, y), collision: ctx.col, joy: $('#joy') });
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); rig.resize(w, h); }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));

  // ---------------- walking: the area follows the visitor
  let busy = false, saved = null;
  function trackArea() { const a = areaAt(camera.position.x, camera.position.z, state.hiddenOpen); if (a === state.area) return; state.area = a; audio.setArea(a); fifi.attention = a === 'counter'; if (state.entered) UI.areaHint(AREAS[a]); }
  async function closeup(key) { const c = ctx.close[key]; busy = true; saved = rig.pose(); rig.locked = true; await rig.goTo(c.pos, c.look, 1.4); busy = false; }
  async function backFromCloseup() { busy = true; if (saved) await rig.tweenTo(saved, 1.1); saved = null; rig.locked = false; busy = false; }
  const hint = (t) => UI.say(t, 2600);

  // ---------------- order flow (absolute timestamps; the finished order waits on the counter and vanishes when taken)
  function startOrder() {
    UI.say(FIFI.counter, 4500); setTimeout(() => UI.openMenu((drink, dessert) => {
      state.order = null; set({ order: createOrder(drink.id, dessert?.id, Date.now()) }); audio.tap();
      UI.say(FIFI.ordered(drink.name), 3800, () => UI.say(FIFI.explore, 8000)); tickOrder();
    }, null), 1500);
  }
  let trayShown = false, trayHit = null, trayVanish = null, trayExtra = []; const TRAY = [6.7, 1.04, 1.7];
  function showTray(o) {
    if (trayShown) return; trayShown = true;
    const t = ctx.tray; t.clear(); t.scale.setScalar(1); t.position.set(...TRAY); const d = MENU.find((m) => m.id === o.drink);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 20), new THREE.MeshStandardMaterial({ color: '#5b3a20', roughness: 0.7 })); tray.position.y = 0.01; t.add(tray);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.075, 14), new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.4 })); cup.position.set(-0.05, 0.055, 0); t.add(cup);
    const liq = new THREE.Mesh(new THREE.CircleGeometry(0.044, 14), new THREE.MeshBasicMaterial({ color: d.color })); liq.rotation.x = -Math.PI / 2; liq.position.set(-0.05, 0.091, 0); t.add(liq);
    if (o.dessert) { const ds = MENU.find((m) => m.id === o.dessert); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 14), new THREE.MeshStandardMaterial({ color: ds.color })); p.position.set(0.09, 0.03, 0.02); t.add(p); }
    const before = ctx.steams.length; ctx.steam(TRAY[0] - 0.05, TRAY[1] + 0.13, TRAY[2]); trayExtra = ctx.steams.slice(before);
    const glow = ctx.glowSprite(TRAY[0], TRAY[1] + 0.1, TRAY[2], 0.7, 0.5); if (glow) trayExtra.push(glow);
    t.visible = true; trayHit = ctx.hit(TRAY[0], TRAY[1] + 0.12, TRAY[2], 0.3, 'tray', 'counter');
  }
  function removeTray() {
    ctx.tray.visible = false; ctx.tray.clear(); trayShown = false; trayVanish = null;
    trayExtra.forEach((x) => { x.parent?.remove(x); const i = ctx.steams.indexOf(x); if (i >= 0) ctx.steams.splice(i, 1); }); trayExtra = [];
    if (trayHit) { trayHit.userData.halo?.parent?.remove(trayHit.userData.halo); const hi = ctx.halos.indexOf(trayHit); if (hi >= 0) ctx.halos.splice(hi, 1); trayHit.parent?.remove(trayHit); const i = ctx.hits.indexOf(trayHit); if (i >= 0) ctx.hits.splice(i, 1); trayHit = null; }
  }
  function collectOrder() {
    const o = state.order; if (orderStatus(o, Date.now()) !== 'ready') return;
    set({ order: collect(o, Date.now()) }); UI.setChip(null); audio.tap();
    if (trayHit) trayHit.userData.off = true; trayExtra.forEach((x) => { x.visible = false; }); trayVanish = { t: 0 }; UI.say(FIFI.collected, 5000);
  }
  function tickOrder() {
    const o = state.order, now = Date.now(); const st = orderStatus(o, now);
    if (st === 'none' || st === 'collected') { UI.setChip(null); return; }
    if (st === 'preparing') { UI.setChip(`سفارش در راه است · ${formatRemaining(remainingMs(o, now))}`, false, () => hint('پیشخوان، بیرون، کنار طاق ورودی.')); return; }
    if (!o.announced) { state.order = announce(o); set({ order: state.order }); audio.chime(); UI.say(FIFI.ready, 5500); }
    showTray(state.order);
    UI.setChip('سفارشت آماده است', true, () => hint('بیا پیشخوان؛ سفارشت اونجا منتظره.'));
  }
  function fifiTap() { const o = state.order, st = orderStatus(o, Date.now()); audio.tap(); if (st === 'preparing') return UI.say(FIFI.waiting, 4200); if (st === 'ready') return collectOrder(); startOrder(); }

  // ---------------- interactions
  function growSeed() { state.seed = Math.min(3, (state.seed || 0) + 1); set({ seed: state.seed }); ctx.seedStages.forEach((g, i) => { g.visible = i === state.seed; }); audio.tap(); }
  async function withOverlay(key, node, after) { audio.duck(true); await closeup(key); UI.openOverlay(node, async () => { audio.duck(false); after?.(); await backFromCloseup(); }); }
  function openGarden() { ctx.hidden.visible = true; setHidden(true); if (envHit) envHit.userData.off = false; if (vinesHit) { vinesHit.userData.off = true; } }
  const HANDLERS = {
    fifi: fifiTap,
    alchemist: () => { audio.tap(); withOverlay('alchemist', UI.bookWithCover(ctx.alchemistCoverCanvas, ALCHEMIST.pages, audio)); },
    notebook: () => { discover('notebook'); audio.page(); withOverlay('notebook', UI.notebook(audio)); },
    sketchbook: () => { audio.page(); const studio = UI.paintStudio(audio); audio.duck(true); closeup('sketchbook').then(() => UI.openOverlay(studio, async () => { studio.cancel(); audio.duck(false); await backFromCloseup(); })); },
    tray: () => collectOrder(),
    camera: () => { audio.tap(); UI.openOverlay(UI.viewer(PHOTOS, 0)); },
    seed: growSeed, water: () => { ctx.waterKick = 1; audio.tap(); },
    vines: () => { if (!state.hiddenOpen) { set({ hiddenOpen: true }); ctx.vineOpen = 0.001; audio.paper(); openGarden(); setTimeout(() => hint('پرده‌ی پیچک کنار رفت؛ می‌تونی بری تو.'), 600); } },
    envelope: () => { discover('letter'); audio.paper(); audio.duck(true); closeup('envelope').then(() => { const sc = UI.letterScene(audio); UI.openOverlay(sc, async () => { sc.cancel(); audio.duck(false); await backFromCloseup(); }); }); },
  };
  function interact(id) {
    if (id.startsWith('plant:')) { audio.tap(); const p = SYMBOLIC_PLANTS.find((x) => x.id === id.slice(6)); return UI.openOverlay(UI.card(p.name, p.text)); }
    if (id.startsWith('book:')) { audio.page(); return UI.openOverlay(UI.card('', OTHER_BOOKS[+id.slice(5) % OTHER_BOOKS.length])); }
    if (id.startsWith('photo:')) { audio.tap(); return UI.openOverlay(UI.viewer(PHOTOS, +id.slice(6))); }
    if (id.startsWith('garden:')) { audio.tap(); return UI.openOverlay(UI.card('', GARDEN_MESSAGES[+id.slice(7) % GARDEN_MESSAGES.length])); }
    HANDLERS[id]?.();
  }
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); const REACH = { fifi: 4.6, vines: 4.8, tray: 4.6 }, REACH_DEFAULT = 3.7;
  function tap(x, y) {
    if (!state.entered || busy || UI.overlayOpen()) return;
    v2.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(v2, camera);
    const hits = ray.intersectObjects(ctx.hits.filter((h) => !h.userData.off), false); if (!hits.length) return;
    const top = hits.find((h) => /^(vines|tray|envelope|fifi)$/.test(h.object.userData.id)) || hits[0]; const { id, r } = top.object.userData;
    const d = camera.position.distanceTo(top.object.position) - (r || 0) * 0.5;
    if (d > (REACH[id] ?? REACH_DEFAULT)) return hint('کمی نزدیک‌تر برو.');
    interact(id);
  }

  // ---------------- entrance sequence
  const intro = $('#intro'), enter = $('#enter'), skip = $('#skip');
  function begin() { $('#hud').hidden = false; $('#joy').hidden = false; UI.initSound(audio, () => UI.guide()); state.entered = true; tickOrder(); }
  const START = [0, 9.4];
  async function enterCafe() {
    enter.hidden = true; skip.hidden = true; audio.start(); audio.setArea('entrance'); audio.door(); intro.classList.add('gone');
    await rig.goTo([0, 1.6, 2.6], [0, 2.0, -4], 3.4);
    await rig.goTo([0, 1.6, -1.4], [0, 1.9, -6], 2.4);
    state.area = 'hall'; audio.setArea('hall'); begin(); rig.locked = false; UI.areaHint(AREAS.hall); setTimeout(() => UI.say(FIFI.welcome, 5500), 600); setTimeout(showGuideOnce, 1200);
  }
  function skipIntro() { enter.hidden = true; skip.hidden = true; audio.start(); intro.classList.add('gone'); rig.place(0, -1.2, 0, 0); state.area = 'hall'; audio.setArea('hall'); begin(); rig.locked = false; UI.areaHint(AREAS.hall); setTimeout(() => UI.say(FIFI.welcome, 5500), 900); setTimeout(showGuideOnce, 1500); }
  function showGuideOnce() { if (state.guideSeen) return; set({ guideSeen: true }); UI.guide(); }
  let stageB = false; function reveal() { if (stageB) return; stageB = true; intro.classList.add('reveal'); setTimeout(() => { enter.hidden = false; }, 1600); }
  if (state.hiddenOpen) { ctx.hidden.visible = true; ctx.vineOpen = 1; openGarden(); }
  rig.snap([START[0], 1.7, START[1]], [0, 2.6, 0]); applyTier();
  skip.hidden = false; skip.onclick = (e) => { e.stopPropagation(); skipIntro(); }; enter.onclick = enterCafe; intro.addEventListener('pointerdown', () => reveal());
  setTimeout(reveal, 3600);
  if (q.has('hall')) { intro.classList.add('gone'); state.entered = true; rig.place(+(q.get('x') ?? 0), +(q.get('z') ?? -1), +(q.get('yaw') ?? 0), +(q.get('pitch') ?? 0)); state.guideSeen = true; if (q.has('open')) { state.hiddenOpen = true; ctx.vineOpen = 1; openGarden(); } begin(); rig.locked = false; }

  // ---------------- main loop
  let last = performance.now(), t = 0, acc = 0, frames = 0, fastWins = 0, orderTimer = 0; const fps = DEBUG ? Object.assign(document.createElement('div'), { style: 'position:fixed;bottom:4px;left:4px;z-index:99;font:11px monospace;color:#000;background:#fff8;padding:2px 4px' }) : null; if (fps) document.body.append(fps);
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (document.hidden) return; t += dt; ctx.time.value = t;
    ctx.flames.forEach((f) => { const k = 1 + Math.sin(t * 9 + f.userData.ph) * 0.1 + Math.sin(t * 17 + f.userData.ph * 2) * 0.06; f.scale.set(0.05 * (1 + (k - 1) * 0.5), 0.1 * k, 1); });
    Object.values(ctx.lights).forEach((l, i) => { l.intensity = l.userData.base * (1 + Math.sin(t * 6 + i * 2) * 0.03 + Math.sin(t * 13 + i) * 0.02); });
    ctx.steams.forEach((s) => { const p = (t * 0.25 + s.userData.ph) % 1; s.position.set(s.userData.x + Math.sin(t + s.userData.ph * 6) * 0.01, s.userData.y + p * 0.14, s.userData.z); s.scale.setScalar(0.05 + p * 0.07); s.material.opacity = 0.14 * Math.sin(p * Math.PI); });
    if (ctx.water) { ctx.waterKick = Math.max(0, (ctx.waterKick || 0) - dt * 0.8); ctx.water.scale.setScalar(1 + Math.sin(t * 2) * 0.01 + ctx.waterKick * Math.sin(t * 22) * 0.03); }
    if (ctx.vineOpen > 0 && ctx.vineOpen < 1) ctx.vineOpen = Math.min(1, ctx.vineOpen + dt * 0.6); if (state.hiddenOpen && !ctx.vineOpen) ctx.vineOpen = 1;
    ctx.curtain?.update(t, ctx.vineOpen || 0);
    { const cp = camera.position, quiet = UI.overlayOpen() || !state.entered; ctx.halos.forEach((h) => { const sp = h.userData.halo; if (!sp) return; const d = Math.hypot(h.position.x - cp.x, h.position.z - cp.z); const vis = !quiet && !h.userData.off && d < 9 && (h.userData.id !== 'envelope' || state.hiddenOpen); sp.visible = vis; if (vis) { const k = 1 + Math.sin(t * 2.1 + sp.userData.ph) * 0.12; sp.scale.setScalar(sp.userData.base * k); sp.material.opacity = (0.3 + 0.3 * Math.min(1, Math.max(0, (9 - d) / 5))) * (0.8 + 0.2 * Math.sin(t * 2.1 + sp.userData.ph)); } }); }
    if (trayVanish) { trayVanish.t += dt; const k = Math.max(0, 1 - trayVanish.t / 0.9), e = k * k; ctx.tray.scale.setScalar(Math.max(0.001, e)); ctx.tray.position.y = TRAY[1] + (1 - k) * 0.22; if (k <= 0) removeTray(); }
    if (ctx.bird) { ctx.bird.position.y = 1.5 + Math.sin(t * 2.2) * 0.05; ctx.bird.rotation.y = 2 + Math.sin(t * 0.5) * 0.5; }
    fifi.update(dt, camera); rig.update(dt); if (state.entered && !rig.tween) trackArea();
    if ((orderTimer += dt) > 0.25) { orderTimer = 0; tickOrder(); }
    renderer.render(scene, camera);
    acc += dt; frames++; if (frames >= 120) { const avg = acc / frames; acc = 0; frames = 0; if (!q.has('q')) { if (avg > 0.034 && tier > 0) { tier--; applyTier(); } else if (avg < 0.0175 && tier < 2 && ++fastWins > 3) { tier++; fastWins = 0; applyTier(); } } if (fps) fps.textContent = `${(1 / avg).toFixed(0)}fps tier${tier} calls${renderer.info.render.calls} tris${renderer.info.render.triangles}`; }
  }
  requestAnimationFrame(frame);
  $('#loader').style.opacity = 0; setTimeout(() => $('#loader').remove(), 900);
  if (DEBUG) window.__nehal = { get busy() { return busy; }, get saved() { return saved; }, rig, ctx, state, interact, tap, camera, scene, renderer, fifi, audio, UI, hint, areaAt };
}
boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:0;display:grid;place-items:center;font-family:Vazirmatn,sans-serif;padding:24px;text-align:center">این مرورگر نتوانست نهال را باز کند. لطفاً مرورگر دیگری امتحان کن.</p>'); });
