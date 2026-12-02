import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs'; import { createServer } from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve('dist'); const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.hdr': 'application/octet-stream', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); }).listen(4393);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await (await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })).newPage();
await pg.goto('http://localhost:4393/?debug&q=1&hall&x=0&z=-1'); await pg.waitForTimeout(8000);
const out = await pg.evaluate(() => { const n = window.__nehal; const T = window.THREE; const res = {};
  const cases = { notebook: [[-5.2, -8.6], [-5.8, -9.65]], camera: [[6.2, -10.8], [6.0, -11.85]], seed: [[1.4, -8.2], [1.4, -9.3]], water: [[-1.4, -7.4], [-1.4, -8.5]], fifi: [[5.5, 3.6], [5.55, 1.62]] };
  for (const [id, [p, t]] of Object.entries(cases)) { const yaw = Math.atan2(-(t[0] - p[0]), -(t[1] - p[1])); n.rig.place(p[0], p[1], yaw, -0.25); n.camera.updateMatrixWorld(true); const h = n.ctx.hits.find((x) => x.userData.id === id); const v = h.position.clone().project(n.camera);
    const rc = new n.camera.constructor().constructor; res[id] = { scr: [(v.x + 1) / 2 * innerWidth | 0, (1 - v.y) / 2 * innerHeight | 0], z: +v.z.toFixed(3), pos: h.position.toArray(), d: n.camera.position.distanceTo(h.position).toFixed(2), off: h.userData.off }; }
  return res; });
console.log(JSON.stringify(out, null, 1)); await b.close(); srv.close();
