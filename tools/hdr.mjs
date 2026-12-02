// Downsample a Poly Haven .hdr (RGBE) to a tiny environment map (box filter in linear space) and write it back as RGBE.
import fs from 'node:fs';
const [,, inp, out, W = '512'] = process.argv; const buf = fs.readFileSync(inp);
let p = 0; const line = () => { let s = ''; while (buf[p] !== 10) s += String.fromCharCode(buf[p++]); p++; return s; };
let l; let w, h; while ((l = line()) !== '') {} const dim = line().split(' '); h = +dim[1]; w = +dim[3];
const px = new Float32Array(w * h * 3);
for (let y = 0; y < h; y++) { // new-style RLE scanlines
  const sc = new Uint8Array(w * 4); if (buf[p] !== 2 || buf[p + 1] !== 2) throw new Error('unsupported rle'); p += 4;
  for (let c = 0; c < 4; c++) { let x = 0; while (x < w) { let n = buf[p++]; if (n > 128) { n -= 128; const v = buf[p++]; while (n--) sc[(x++) * 4 + c] = v; } else { while (n--) sc[(x++) * 4 + c] = buf[p++]; } } }
  for (let x = 0; x < w; x++) { const e = sc[x * 4 + 3]; const f = e ? Math.pow(2, e - 136) : 0; for (let c = 0; c < 3; c++) px[(y * w + x) * 3 + c] = sc[x * 4 + c] * f; }
}
const ow = +W, oh = ow / 2, fx = w / ow, fy = h / oh; const o = Buffer.alloc(ow * oh * 4);
for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) { let r = 0, g = 0, b = 0, n = 0; for (let j = Math.floor(y * fy); j < Math.floor((y + 1) * fy); j++) for (let i = Math.floor(x * fx); i < Math.floor((x + 1) * fx); i++) { const k = (j * w + i) * 3; r += px[k]; g += px[k + 1]; b += px[k + 2]; n++; }
  r /= n; g /= n; b /= n; const m = Math.max(r, g, b); const q = (y * ow + x) * 4; if (m < 1e-32) { o[q] = o[q + 1] = o[q + 2] = o[q + 3] = 0; continue; } const ex = Math.ceil(Math.log2(m) + 1e-9); const s = Math.pow(2, -ex) * 256; o[q] = Math.min(255, r * s); o[q + 1] = Math.min(255, g * s); o[q + 2] = Math.min(255, b * s); o[q + 3] = ex + 128; }
// flat (non-RLE) RGBE is valid
fs.writeFileSync(out, Buffer.concat([Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${oh} +X ${ow}\n`), o])); console.log('wrote', out, ow, oh);
