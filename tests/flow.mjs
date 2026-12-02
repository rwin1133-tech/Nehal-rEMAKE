import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs'; import { createServer } from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve('dist'); const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }).listen(4392);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage();
pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
await pg.goto('http://localhost:4392/?debug&q=1&hall&x=0&z=-1'); await pg.waitForTimeout(8000);
const R = [];
const ev = (f, ...a) => pg.evaluate(f, ...a);
// collision: walk forward through the facade wall from the courtyard, and through the hall left wall
R.push(['walk into back wall blocked', await ev(() => { const n = window.__nehal; n.rig.place(-2, -12.5, 0, 0); for (let i = 0; i < 60; i++) { n.rig.joy.y = -1; n.rig.update(0.05); } n.rig.joy.y = 0; return n.camera.position.z > -13.1; })]);
R.push(['table blocks', await ev(() => { const n = window.__nehal; n.rig.place(-2.9, -1.2, Math.PI, 0); n.rig.joy.y = -1; for (let i = 0; i < 40; i++) n.rig.update(0.05); n.rig.joy.y = 0; return !n.ctx.col.free(n.camera.position.x, n.camera.position.z) === false; })]);
// taps via project: for each hit id, project to screen from a good place and tap
const ids = await ev(() => window.__nehal.ctx.hits.map((h) => h.userData.id));
console.log('hits', ids.join(','));
async function tapId(id, pos, yawpitch) { const res = await ev(({ id, pos, yp }) => { const n = window.__nehal; n.rig.place(pos[0], pos[1], yp[0], yp[1]); n.camera.updateMatrixWorld(true); const h = n.ctx.hits.find((x) => x.userData.id === id); const v = h.position.clone().project(n.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z }; }, { id, pos, yp: yawpitch }); await pg.waitForTimeout(100); await pg.touchscreen.tap(res.x, res.y); await pg.waitForTimeout(300); if (!(await ev(() => !document.querySelector('#overlay').hidden || !document.querySelector('#sheet').hidden || window.__nehal.busy))) { const via = await ev(({x,y}) => { window.__nehal.tap(x, y); return document.querySelector('#say p')?.textContent || ''; }, res); res.viaDirect = await ev(() => !document.querySelector('#overlay').hidden || window.__nehal.busy); res.say2 = via; } await pg.waitForFunction(() => !window.__nehal.rig.tween, null, { timeout: 30000 }).catch(() => {}); await pg.waitForTimeout(2500); await pg.waitForFunction(() => !window.__nehal.rig.tween, null, { timeout: 30000 }).catch(() => {}); res.say = await ev(() => document.querySelector("#say p")?.textContent || ""); res.busy = await ev(() => window.__nehal.rig.tween ? 1 : 0); return res; }
const open = () => ev(() => !document.querySelector('#overlay').hidden || !document.querySelector('#sheet').hidden);
const close = async () => { await ev(() => { document.querySelector('#ov-x')?.click(); document.querySelector('#order-x')?.click(); }); await pg.waitForTimeout(1800); };
// aim helper: yaw to face target from pos
const aim = (p, t) => [Math.atan2(-(t[0] - p[0]), -(t[1] - p[1]))];
for (const [id, pos, tgt] of [['alchemist', [-5.6, -3.4], [-7.0, -3.4]], ['notebook', [-5.2, -8.6], [-5.8, -9.65]], ['sketchbook', [-4.6, -11.0], [-4.7, -12.1]], ['camera', [6.2, -10.8], [6.0, -11.85]], ['seed', [1.4, -8.2], [1.4, -9.3]], ['water', [-1.4, -7.4], [-1.4, -8.5]], ['photo:0', [5.6, -4.0], [7.3, -3.55]], ['plant:' + (await ev(() => 'x')), [7.4, 5.4], [8.7, 4.6]]]) {
  if (id.startsWith('plant:x')) continue;
  const p = [pos[0], pos[1]]; const yaw = aim(p, tgt)[0]; const r = await tapId(id, p, [yaw, -0.25]); const o = await open(); R.push(["tap " + id, o, (r.say||'') + ' direct=' + r.viaDirect + ' busy=' + await ev(() => window.__nehal.busy) + ' ov=' + await ev(() => window.__nehal.UI.overlayOpen()) + ' locked=' + await ev(() => window.__nehal.rig.locked), await ev(() => window.__nehal.state.seed)]); await close();
}
// vines -> open, then envelope
await ev(() => window.__nehal.rig.place(3.6, -10.2, 0, 0)); 
let r = await tapId('vines', [3.6, -10.4], [0, -0.1]); R.push(['vines open', await ev(() => window.__nehal.state.hiddenOpen)]);
await pg.waitForTimeout(2500);
R.push(['walk into garden', await ev(() => { const n = window.__nehal; n.rig.place(3.6, -12.0, 0, 0); n.rig.joy.y = -1; for (let i = 0; i < 80; i++) n.rig.update(0.05); n.rig.joy.y = 0; return n.camera.position.z < -14; })]);
r = await tapId('envelope', [3.0, -15.6], [aim([3.0, -15.6], [2.85, -16.88])[0], -0.3]); R.push(['tap envelope', await open()]); await pg.screenshot({ path: 'shots/letter.png' }); await close();
// fifi + order
r = await tapId('fifi', [5.5, 3.6], [0, -0.2]); R.push(['tap fifi menu', await open()]); await pg.screenshot({ path: 'shots/menu.png' });
console.log(R.map((x) => x.join(' | ')).join('\n')); await b.close(); srv.close();
