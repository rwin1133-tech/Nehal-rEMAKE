// DOM/CSS layer: dialogue, hints, order chip, menu, flipbook, letter, viewer. Persian, RTL, minimal.
import { POEM_COUPLETS, POEM_PAGES, LETTER, MENU } from '../config/content.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fa = new Intl.NumberFormat('fa-IR');

// ---- dialogue (Fifi)
let sayTimer;
export function say(text, ms = 7000, onDone) {
  const box = $('#say'); box.querySelector('p').textContent = text; box.hidden = false; box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
  clearTimeout(sayTimer); sayTimer = setTimeout(() => { box.hidden = true; onDone?.(); }, ms);
}
export function hideSay() { clearTimeout(sayTimer); $('#say').hidden = true; }
$('#say').addEventListener('pointerdown', (e) => { e.stopPropagation(); hideSay(); });

let areaTimer;
export function areaHint(name) { const a = $('#area'); a.textContent = name; a.classList.add('on'); clearTimeout(areaTimer); areaTimer = setTimeout(() => a.classList.remove('on'), 2600); }

export function setChip(text, ready, onTap) { const c = $('#chip'); if (!text) { c.hidden = true; return; } c.hidden = false; c.textContent = text; c.classList.toggle('ready', !!ready); c.onclick = onTap; }

// ---- sound control (discreet)
const spk = (muted) => `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/>${muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'}</svg>`;
export function initSound(audio, onGuide) {
  const btn = $('#snd'), vol = $('#vol'), r = $('#vol-r'), mute = $('#mute'); const sync = () => { btn.innerHTML = spk(audio.prefs.muted); mute.textContent = audio.prefs.muted ? 'پخش صدا' : 'بی‌صدا'; r.value = audio.prefs.volume; };
  sync(); btn.onclick = () => { vol.hidden = !vol.hidden; }; r.oninput = () => { audio.setVolume(+r.value); if (audio.prefs.muted) { audio.setMuted(false); sync(); } };
  { const cr = document.createElement('button'); cr.className = 'mute-btn'; cr.textContent = 'اعتبارها'; cr.onclick = () => { const c = card('اعتبارها', ''); c.lastChild.innerHTML = 'صداهای محیطی: «Windy Forest and Birds Ambience» (Alex_Jauk)، «Nature Ambient» (Yurasoop)، «Rain in Forest, Birds, Nature» (SoundsForYou). فونت: وزیرمتن (Vazirmatn، OFL). موتور سه‌بعدی: three.js. برند، لوگو و عکس‌ها متعلق به بنیان‌گذار نهال است. جلوه‌های صوتی کوتاه به‌صورت موقت ساخته شده‌اند.'; openOverlay(c); }; $('#vol').append(cr); }
  { const pl = document.createElement('button'); pl.className = 'mute-btn'; pl.textContent = 'لیست پخش'; pl.onclick = () => { const n = playlist(audio); openOverlay(n, () => n.cancel()); }; $('#vol').append(pl); }
  if (onGuide) { const g = document.createElement('button'); g.className = 'mute-btn'; g.textContent = 'راهنما'; g.onclick = () => { $('#vol').hidden = true; onGuide(); }; $('#vol').append(g); }
  mute.onclick = () => { audio.setMuted(!audio.prefs.muted); sync(); }; $('#vol').addEventListener('pointerdown', (e) => e.stopPropagation());
}

export function playlist(audio) {
  const root = el('div', 'card playlist'); root.append(el('h3', '', 'لیست پخش'));
  const note = el('p', 'pl-note'); root.append(note); const list = el('div', 'pl-list'); root.append(list);
  const ctl = el('div', 'pl-ctl'); const prev = el('button', '', '‹'), play = el('button', 'pl-play', ''), next = el('button', '', '›'), auto = el('button', 'pl-auto', 'خودکار (بر اساس مکان)'); ctl.append(next, play, prev); root.append(ctl, auto);
  const draw = () => { list.innerHTML = '';
    audio.tracks().forEach((t) => { const st = audio.status[t.id] || (audio.started ? 'loading' : 'idle'); const row = el('button', 'pl-row' + (audio.manual === t.id ? ' on' : ''), '');
      const label = { ok: audio.manual === t.id ? (audio.paused ? 'ایست' : 'در حال پخش') : '', loading: 'در حال بارگذاری…', error: 'فایل باز نشد', idle: '' }[st];
      row.innerHTML = `<span>${t.title || t.id}</span><small>${label}</small>`; row.disabled = st !== 'ok'; row.onclick = () => audio.select(t.id); list.append(row); });
    note.textContent = audio.manual ? 'پخش دستی' : 'حالت خودکار: صدا با رفتن به هر بخش تغییر می‌کند.'; play.textContent = audio.paused ? '▶' : '❚❚'; auto.classList.toggle('on', !audio.manual);
    const bad = audio.tracks().some((t) => audio.status[t.id] === 'error'); if (bad) note.textContent += ' اگر «فایل باز نشد» می‌بینی، سایت را از یک آدرس http یا لینک اینترنتی باز کن (نه با دوبار کلیک روی فایل) و نام فایل‌ها را در public/assets/audio چک کن.'; };
  prev.onclick = () => audio.step(-1); next.onclick = () => audio.step(1); play.onclick = () => { if (!audio.manual) { const f = audio.tracks().find((t) => audio.status[t.id] === 'ok'); if (f) audio.select(f.id); } else audio.togglePause(); }; auto.onclick = () => audio.auto();
  audio.listeners.add(draw); root.cancel = () => audio.listeners.delete(draw); draw(); return root;
}

// ---- menu
const cupSVG = (kind, color) => {
  const body = { small: 'M14 20h20l-2 14a4 4 0 0 1-4 3.5h-8a4 4 0 0 1-4-3.5z', wide: 'M8 20h32l-3 14a5 5 0 0 1-5 4H16a5 5 0 0 1-5-4z', tall: 'M12 12h24l-3 24a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3z', glass: 'M13 14h22l-2.5 22a4 4 0 0 1-4 3.5h-9a4 4 0 0 1-4-3.5z' }[kind];
  return `<svg viewBox="0 0 48 48"><path d="${body}" fill="#f2e8d0" stroke="#8a6a3a" stroke-width="1.6"/><path d="${body}" fill="${color}" opacity=".85" transform="translate(0 4) scale(1 .6)" transform-origin="24 24"/><path d="M36 22c5 0 6 8 0 8" fill="none" stroke="#8a6a3a" stroke-width="1.6"/><path d="M20 10c-2-3 2-4 0-7M27 10c-2-3 2-4 0-7" fill="none" stroke="#b7a37a" stroke-width="1.2" stroke-linecap="round"/></svg>`;
};
const dessertSVG = (id, color) => id === 'cake'
  ? `<svg viewBox="0 0 48 48"><path d="M6 36V22l18-10 18 10v14z" fill="${color}" stroke="#8a5a2a" stroke-width="1.6"/><path d="M6 22l18 8 18-8" fill="none" stroke="#f3e5c5" stroke-width="3"/><circle cx="24" cy="12" r="2.5" fill="#7d8a45"/></svg>`
  : `<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="15" fill="${color}" stroke="#5b3a28" stroke-width="1.6"/><circle cx="19" cy="22" r="2.2" fill="#2d1b12"/><circle cx="28" cy="27" r="2.2" fill="#2d1b12"/><circle cx="21" cy="32" r="2" fill="#2d1b12"/><circle cx="30" cy="20" r="1.8" fill="#2d1b12"/></svg>`;
export function openMenu(onOrder, onCancel) {
  const sheet = $('#sheet'), d = $('#menu-drinks'), s = $('#menu-desserts'), go = $('#order-go'); let drink = null, dessert = null;
  d.innerHTML = s.innerHTML = ''; go.disabled = true;
  const mk = (it, parent, svg, pick) => { const b = el('button', 'item'); b.innerHTML = `${svg}<b>${it.name}</b><small>${it.note}</small>`; b.onclick = () => { pick(it, b); }; parent.append(b); return b; };
  MENU.filter((m) => m.kind === 'drink').forEach((it) => mk(it, d, cupSVG(it.cup, it.color), (x, b) => { drink = x; d.querySelectorAll('.item').forEach((n) => n.classList.remove('sel')); b.classList.add('sel'); go.disabled = false; }));
  MENU.filter((m) => m.kind === 'dessert').forEach((it) => mk(it, s, dessertSVG(it.id, it.color), (x, b) => { const same = dessert === x; dessert = same ? null : x; s.querySelectorAll('.item').forEach((n) => n.classList.remove('sel')); if (!same) b.classList.add('sel'); }));
  sheet.hidden = false; $('#order-x').onclick = () => { sheet.hidden = true; onCancel?.(); }; go.onclick = () => { sheet.hidden = true; onOrder(drink, dessert); };
}
export function closeMenu() { $('#sheet').hidden = true; }

// ---- overlay plumbing
let onClose = null;
export function openOverlay(node, closeCb) { const ov = $('#overlay'), body = $('#ov-body'); body.innerHTML = ''; body.append(node); ov.hidden = false; ov.style.animation = 'none'; void ov.offsetWidth; ov.style.animation = ''; onClose = closeCb; }
export function closeOverlay() { const ov = $('#overlay'); if (ov.hidden) return; ov.hidden = true; $('#ov-body').innerHTML = ''; const f = onClose; onClose = null; f?.(); }
$('#ov-x').onclick = closeOverlay;
export const overlayOpen = () => !$('#overlay').hidden;

// ---- flipbook (RTL: next page = pull the left edge over the spine)
export function flipbook(pages, audio) {
  const wrap = el('div'); const book = el('div', 'book'); let i = 0; const n = pages.length;
  pages.forEach((p, k) => { p.classList.add('pg'); p.style.zIndex = n - k; if (k > 0 && !p.querySelector('.num') && !p.classList.contains('cover')) { const nm = el('div', 'num', `${fa.format(k)}`); p.append(nm); } book.append(p); });
  const go = (d) => { if (d > 0 && i < n - 1) { pages[i].classList.add('flipped'); i++; audio?.page(); } else if (d < 0 && i > 0) { i--; pages[i].classList.remove('flipped'); audio?.page(); } };
  let sx = null; book.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  book.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) go(dx > 0 ? 1 : -1); else { const r = book.getBoundingClientRect(); go(e.clientX < r.left + r.width / 2 ? 1 : -1); } });
  const hint = el('div', 'hint-arrows'); hint.innerHTML = '<span>‹</span><span>›</span>'; wrap.append(book, hint); wrap.go = go; return wrap;
}
const kraft = (inner) => { const p = el('div', 'cover'); p.style.background = 'linear-gradient(135deg,#8a6a3e,#a9824e)'; p.style.display = 'grid'; p.style.placeItems = 'center'; p.innerHTML = inner; return p; };
export function notebook(audio) {
  const pages = [kraft('<svg viewBox="0 0 100 100" width="80" height="80" fill="none" stroke="#e6d3a2" stroke-width="2.4" stroke-linecap="round"><path d="M50 88V46"/><path d="M50 62c-14 0-22-10-22-22 14 0 22 8 22 22z"/><path d="M50 52c12 0 20-9 20-20-12 0-20 8-20 20z"/></svg>')];
  POEM_PAGES.forEach((group) => { const p = el('div', 'poem'); group.forEach((ci) => { const c = el('div', 'c'); POEM_COUPLETS[ci].forEach((line) => c.append(el('div', 'l', line))); p.append(c); }); pages.push(p); });
  return flipbook(pages, audio);
}
export function bookWithCover(coverCanvas, texts, audio) {
  const cover = el('div', 'cover'); const img = new Image(); img.src = coverCanvas.toDataURL('image/png'); cover.append(img);
  const pages = [cover, ...texts.map((t) => { const p = el('div'); p.append(el('div', 'txt', t)); return p; })];
  return flipbook(pages, audio);
}
export function sketchbook(canvases, audio) {
  const pages = [kraft('<svg viewBox="0 0 100 100" width="70" height="70" fill="none" stroke="#e6d3a2" stroke-width="2.4" stroke-linecap="round"><path d="M20 80c20-4 40-24 60-60"/><path d="M50 50c-6-14 2-22 14-24-2 12-6 20-14 24z"/></svg>'), ...canvases.map((c) => { const p = el('div', 'cover'); const im = new Image(); im.src = c.toDataURL(); p.append(im); return p; })];
  return flipbook(pages, audio);
}


// ---- painting studio: a real, persistent canvas (soft brush, pencil, eraser, colours, undo, save)
export function paintStudio(audio) {
  const W = 600, H = 800, KEY = 'nehal.paint', PAPER = '#f6efdc';
  const root = el('div', 'paint'); const wrap = el('div', 'paint-wrap'); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'paint-cv'; wrap.append(cv);
  const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
  try { const d = localStorage.getItem(KEY); if (d) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0); im.src = d; } } catch (e) { /* storage unavailable: painting still works for this visit */ }
  const save = () => { try { localStorage.setItem(KEY, cv.toDataURL('image/png')); } catch (e) { /* ignore */ } };
  const COLORS = ['#7d8a45', '#a9b36b', '#2f4a2c', '#c98f8d', '#e0a24f', '#b8733d', '#6f8f9a', '#3b2f22', '#fffaf0'];
  let tool = 'brush', color = COLORS[0], size = 14; const undo = [];
  const bar = el('div', 'paint-bar'); const tools = {};
  [['brush', 'قلم‌مو'], ['pencil', 'مداد'], ['eraser', 'پاک‌کن']].forEach(([k, label]) => { const b = el('button', 'paint-tool', label); b.onclick = () => { tool = k; sync(); }; tools[k] = b; bar.append(b); });
  const range = document.createElement('input'); range.type = 'range'; range.min = 2; range.max = 40; range.value = size; range.setAttribute('aria-label', 'اندازهٔ قلم'); range.oninput = () => { size = +range.value; }; bar.append(range);
  const sw = el('div', 'paint-colors'); const swBtns = COLORS.map((c) => { const b = el('button', 'paint-sw'); b.style.background = c; b.setAttribute('aria-label', 'رنگ'); b.onclick = () => { color = c; if (tool === 'eraser') tool = 'brush'; sync(); }; sw.append(b); return b; });
  const act = el('div', 'paint-actions'); const bUndo = el('button', '', 'بازگشت'), bClear = el('button', '', 'تازه'), bSave = el('button', 'primary', 'ذخیرهٔ عکس'); act.append(bUndo, bClear, bSave);
  const sync = () => { Object.entries(tools).forEach(([k, b]) => b.classList.toggle('on', k === tool)); swBtns.forEach((b, i) => b.classList.toggle('on', COLORS[i] === color && tool !== 'eraser')); };
  const snap = () => { undo.push(g.getImageData(0, 0, W, H)); if (undo.length > 15) undo.shift(); };
  bUndo.onclick = () => { const d = undo.pop(); if (d) { g.putImageData(d, 0, 0); save(); audio?.tap(); } };
  bClear.onclick = () => { snap(); g.fillStyle = PAPER; g.fillRect(0, 0, W, H); save(); audio?.page(); };
  bSave.onclick = () => { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'nehal-painting.png'; document.body.append(a); a.click(); a.remove(); };
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  let last = null, mid = null;
  const style = () => { if (tool === 'eraser') { g.strokeStyle = PAPER; g.shadowBlur = 0; g.lineWidth = size * 1.6; } else if (tool === 'pencil') { g.strokeStyle = color; g.shadowBlur = 0; g.lineWidth = Math.max(1.5, size * 0.18); g.globalAlpha = 0.9; } else { g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = size * 0.5; g.lineWidth = size; g.globalAlpha = 1; } };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); snap(); last = pos(e); mid = last; g.globalAlpha = 1; style(); g.beginPath(); g.moveTo(...last); g.lineTo(last[0] + 0.01, last[1]); g.stroke(); });
  cv.addEventListener('pointermove', (e) => { if (!last) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const ev of (evs.length ? evs : [e])) { const p = pos(ev), m = [(last[0] + p[0]) / 2, (last[1] + p[1]) / 2]; style(); g.beginPath(); g.moveTo(...mid); g.quadraticCurveTo(last[0], last[1], m[0], m[1]); g.stroke(); last = p; mid = m; } });
  const end = () => { if (!last) return; last = null; g.globalAlpha = 1; g.shadowBlur = 0; save(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const fit = () => { const avail = Math.min(innerWidth - 24, 440), h = innerHeight - 230; cv.style.width = Math.max(180, Math.min(avail, h * 0.75)) + 'px'; };
  fit(); addEventListener('resize', fit); root.cancel = () => { removeEventListener('resize', fit); end(); };
  root.append(bar, wrap, sw, act); sync(); return root;
}

// ---- small cards, viewer, letter
export function card(title, text) { const c = el('div', 'card'); if (title) c.append(el('h3', '', title)); c.append(el('div', '', text)); return c; }
export function viewer(srcs, start = 0) {
  const w = el('div', 'viewer'); const im = new Image(); let i = start; const show = () => { im.src = srcs[i]; }; show();
  const nav = el('div', 'nav'); const nx = el('button', '', '›'), pv = el('button', '', '‹'); nx.onclick = () => { i = (i + srcs.length - 1) % srcs.length; show(); }; pv.onclick = () => { i = (i + 1) % srcs.length; show(); }; nav.append(pv, nx); w.append(im, nav); return w;
}
export function letterScene(audio) {
  const root = el('div'); const env = el('div', 'env'); env.innerHTML = '<div class="back"></div><div class="letter"></div><div class="front"></div><div class="flap"></div>'; root.append(env);
  const T = [setTimeout(() => { env.classList.add('open'); audio?.paper(); }, 900), setTimeout(() => { env.classList.add('out'); audio?.paper(); }, 1900), setTimeout(() => {
    env.style.transition = 'opacity 1s'; env.style.opacity = '0'; const paper = el('div', 'paper', LETTER); paper.style.position = 'absolute'; root.style.position = 'relative'; paper.style.inset = 'auto'; root.append(paper); setTimeout(() => { env.remove(); paper.style.position = 'relative'; }, 1000); }, 3300)];
  root.cancel = () => T.forEach(clearTimeout); return root;
}

// ---- first-visit guide: how to walk, look and touch things (dismiss by tapping anywhere)
export function guide() {
  const root = el('div', 'guide'); root.innerHTML = `
    <div class="g-card">
      <h2>راهنما</h2>
      <div class="g-row"><div class="g-ico g-joy"><i></i></div><p><b>راه رفتن:</b> دایره‌ی پایین‌وسط صفحه را بکش.</p></div>
      <div class="g-row"><div class="g-ico g-look"><i></i></div><p><b>نگاه کردن:</b> هرجای دیگر صفحه انگشتت را بکش تا بچرخی.</p></div>
      <div class="g-row"><div class="g-ico g-tap"><i></i></div><p><b>لمس کردن:</b> هر چیزی که دورش هاله‌ی نورانی دارد — خودِ آن را لمس کن. رنگ هاله به رنگ همان چیز است.</p></div>
      <button class="primary g-ok">فهمیدم</button>
    </div>`;
  root.querySelector('.g-ok').onclick = () => root.remove(); root.addEventListener('pointerdown', (e) => { if (e.target === root) root.remove(); }); document.body.append(root);
}
