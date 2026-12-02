// Neutral botanical line-art, drawn in code. NOT the founder's artwork (see ASSET_MANIFEST).
import { mulberry } from '../utils/rng.js';
export function drawSketch(canvas, seed = 1) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height, r = mulberry(seed * 97 + 5);
  g.fillStyle = '#f3ead4'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#4c4a3e'; g.lineCap = 'round'; g.lineJoin = 'round';
  const leaf = (x, y, len, ang, lw) => { g.save(); g.translate(x, y); g.rotate(ang); g.lineWidth = lw;
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.35, -len * 0.2, len * 0.7, -len * 0.18, len, 0); g.bezierCurveTo(len * 0.7, len * 0.18, len * 0.35, len * 0.2, 0, 0); g.stroke();
    g.lineWidth = lw * 0.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.92, 0); g.stroke();
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(len * i * 0.17, 0); g.lineTo(len * i * 0.17 + len * 0.1, -len * 0.09); g.moveTo(len * i * 0.17, 0); g.lineTo(len * i * 0.17 + len * 0.1, len * 0.09); g.stroke(); } g.restore(); };
  const kind = seed % 3;
  if (kind === 0) { // branch with leaves
    g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.15, h * 0.9); g.quadraticCurveTo(w * 0.45, h * 0.5, w * 0.8, h * 0.12); g.stroke();
    for (let i = 0; i < 7; i++) { const t = 0.12 + i * 0.12, x = w * (0.15 + t * 0.65), y = h * (0.9 - t * 0.78); leaf(x, y, w * 0.26, -0.9 - (i % 2) * 1.2, 2); }
  } else if (kind === 1) { // sprig / seedling
    g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.5, h * 0.92); g.quadraticCurveTo(w * 0.46, h * 0.6, w * 0.52, h * 0.3); g.stroke();
    leaf(w * 0.5, h * 0.55, w * 0.34, -0.35, 2); leaf(w * 0.49, h * 0.5, w * 0.34, -2.8, 2); leaf(w * 0.52, h * 0.32, w * 0.22, -0.6, 2); leaf(w * 0.52, h * 0.32, w * 0.22, -2.5, 2);
    g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(w * 0.5, h * 0.92); g.quadraticCurveTo(w * (0.5 + (r() - 0.5) * 0.3), h * 0.96, w * (0.5 + (r() - 0.5) * 0.5), h * (0.97 + r() * 0.02)); g.stroke(); }
  } else { // small flower
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(w * 0.5, h * 0.9); g.quadraticCurveTo(w * 0.55, h * 0.6, w * 0.5, h * 0.4); g.stroke();
    for (let i = 0; i < 6; i++) { g.save(); g.translate(w * 0.5, h * 0.34); g.rotate((i / 6) * Math.PI * 2); g.beginPath(); g.ellipse(0, -w * 0.11, w * 0.055, w * 0.11, 0, 0, 7); g.stroke(); g.restore(); }
    g.beginPath(); g.arc(w * 0.5, h * 0.34, w * 0.035, 0, 7); g.stroke(); leaf(w * 0.52, h * 0.68, w * 0.3, -0.3, 2); leaf(w * 0.5, h * 0.74, w * 0.28, -2.9, 2);
  }
  g.globalAlpha = 0.06; for (let i = 0; i < 400; i++) { g.fillStyle = '#000'; g.fillRect(r() * w, r() * h, 1.5, 1.5); } g.globalAlpha = 1;
}
