// Poly Haven PBR sets -> small WebP (diffuse sRGB, normal GL, roughness) for the walls/floors/woods.
import sharp from 'sharp'; import fs from 'node:fs';
const SRC = '/home/claude/assets-work', OUT = new URL('../public/assets/tex/', import.meta.url).pathname;
const SETS = { plaster: ['plastered_wall_02_2k.gltf', 'plastered_wall_02', 'arm'], stucco: ['white_stucco_2k.gltf', 'white_stucco', 'arm'], moss: ['worn_mossy_plasterwall_2k.gltf', 'worn_mossy_plasterwall', 'arm'], floor: ['concrete_floor_worn_001_2k.gltf', 'concrete_floor_worn_001', 'rough'], tile: ['floor_tiles_06_2k.gltf', 'floor_tiles_06', 'rough'], wood: ['dark_wood_2k.gltf', 'dark_wood', 'rough'], planks: ['dark_planks_2k.gltf', 'dark_planks', 'arm'] };
for (const [k, [dir, base, r]] of Object.entries(SETS)) {
  const t = `${SRC}/${dir}/textures/`; const files = fs.readdirSync(t);
  const pick = (kind) => files.find((f) => f.includes(`_${kind}_`));
  for (const [kind, name, q] of [['diff', 'd', 78], ['nor_gl', 'n', 80], [r, 'r', 75]]) { const f = pick(kind); if (!f) { console.log('missing', k, kind); continue; }
    let img = sharp(t + f).resize(1024, 1024, { fit: 'fill' }); if (kind === 'arm') img = img.extractChannel('green');
    await img.webp({ quality: q }).toFile(`${OUT}${k}_${name}.webp`); }
  console.log(k, 'ok');
}
