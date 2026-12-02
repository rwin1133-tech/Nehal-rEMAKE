// Converts the downloaded glTF packs into small, mobile-friendly GLBs (resized WebP textures, optional decimation, meshopt).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, quantize, meshopt, getBounds, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs'; import path from 'node:path';
const SRC = '/home/claude/assets-work', OUT = new URL('../public/assets/models/', import.meta.url).pathname;
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
// [out, source dir, gltf path inside dir, {tex, ratio, drop:[node names], fit:{axis,len}, lenTarget}]
let J = JSON.parse(fs.readFileSync(new URL('./models.json', import.meta.url))); if (process.env.ONLY) J = J.filter((j) => process.env.ONLY.split(',').includes(j[0]));
const report = [];
for (const [out, dir, file, o = {}] of J) {
  try {
    const doc = await io.read(path.join(SRC, dir, file)); const root = doc.getRoot();
    (o.drop || []).forEach((n) => root.listNodes().filter((x) => x.getName() === n).forEach((x) => x.dispose()));
    // normalise size (Sketchfab models are in arbitrary units): scale so the chosen axis equals `len` metres
    if (o.fit) { const b = getBounds(root.getDefaultScene()); const ext = b.max.map((v, i) => v - b.min[i]); const cur = ext['xyz'.indexOf(o.fit.axis)]; const s = o.fit.len / cur;
      const scene = root.getDefaultScene(); const wrap = doc.createNode('fit').setScale([s, s, s]); scene.listChildren().forEach((c) => { scene.removeChild(c); wrap.addChild(c); }); scene.addChild(wrap); await doc.transform(flatten()); }
    const before = root.listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);
    await doc.transform(dedup(), prune());
    if (o.ratio) await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: o.ratio, error: 0.01 }));
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [o.tex ?? 512, o.tex ?? 512], quality: 82 }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const after = root.listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((b, p) => b + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);
    fs.writeFileSync(path.join(OUT, out + '.glb'), await io.writeBinary(doc)); const kb = fs.statSync(path.join(OUT, out + '.glb')).size / 1024;
    report.push(`${out.padEnd(34)} ${Math.round(before)}→${Math.round(after)} tris  ${kb.toFixed(0)} KB`);
  } catch (e) { report.push(`${out.padEnd(34)} FAILED ${e.message.slice(0, 140)}`); }
}
console.log(report.join('\n'));
