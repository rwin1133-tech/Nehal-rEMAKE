import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs'; import { createServer } from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve('dist'); const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }).listen(4394);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage();
pg.on('console', (m) => { if (m.type() === 'error') console.log('[err]', m.text().slice(0, 200)); }); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
await pg.goto('http://localhost:4394/?debug&q=1&hall&x=0&z=-1'); await pg.waitForTimeout(8000);
const sc = await pg.evaluate(() => { const n = window.__nehal; n.rig.place(-5.2, -8.6, Math.atan2(5.8 - 5.2 - 0.0, 9.65 - 8.6) * 0 + Math.atan2(-(-5.8 + 5.2), -(-9.65 + 8.6)), -0.25); n.camera.updateMatrixWorld(true); const h = n.ctx.hits.find((x) => x.userData.id === 'notebook'); const v = h.position.clone().project(n.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; });
await pg.touchscreen.tap(sc.x, sc.y);
for (let i = 0; i < 14; i++) { await pg.waitForTimeout(700); console.log(i, await pg.evaluate(() => ({ ov: !document.querySelector('#overlay').hidden, busy: window.__nehal.busy, tw: !!window.__nehal.rig.tween, locked: window.__nehal.rig.locked, say: document.querySelector('#say p')?.textContent }))); }
await pg.screenshot({ path: 'shots/nb.png' }); await b.close(); srv.close();
