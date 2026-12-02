// Web Audio: ambience beds crossfaded by area, soft synthetic effects. Starts only after a user gesture.
import { AUDIO } from '../config/audio-manifest.js';

export class AudioEngine {
  constructor(prefs) {
    this.prefs = prefs; this.ctx = null; this.beds = []; this.area = 'entrance'; this.ready = false; this.started = false; this.manual = null; this.status = {}; this.listeners = new Set();
  }
  start() {
    if (this.started) { this.ctx?.resume(); return; } this.started = true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.prefs.muted ? 0 : this.prefs.volume; this.master.connect(this.ctx.destination);
    this.amb = this.ctx.createGain(); this.amb.gain.value = 0.8; this.amb.connect(this.master); this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.6; this.sfx.connect(this.master);
    this.ctx.resume();
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; document.hidden ? this.ctx.suspend() : (!this.prefs.muted || true) && this.ctx.resume(); });
    this.tracks().forEach((a) => this.loadBed(a)); // lazy: fetch after the first tap; failures are ignored (experience still works)
  }
  tracks() { return [...AUDIO.ambience, ...(AUDIO.music || []).map((m) => ({ areas: {}, ...m }))]; }
  _emit() { this.listeners.forEach((f) => f()); }
  async loadBed(a) {
    this.status[a.id] = 'loading'; this._emit();
    try { // preferred: Web Audio (seamless loops, smooth crossfades)
      const r = await fetch(a.url); if (!r.ok) throw new Error('HTTP ' + r.status);
      const ct = r.headers.get('content-type') || ''; if (ct.includes('text/html')) throw new Error('not an audio file (got HTML)');
      const buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; const g = this.ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(this.amb); src.start(0, Math.random() * buf.duration * 0.5);
      this.beds.push({ a, g }); this.status[a.id] = 'ok';
    } catch (e) {
      console.warn('web-audio bed failed, trying <audio> fallback', a.id, e);
      try { // fallback: plain <audio> element (works where fetch/decode is blocked, e.g. some file:// or strict hosts)
        const el = new Audio(); el.src = a.url; el.loop = true; el.preload = 'auto'; el.volume = 0; el.dataset.id = a.id;
        el.addEventListener('error', () => { this.status[a.id] = 'error'; this._emit(); });
        await el.play(); this.beds.push({ a, el, v: 0 }); this.status[a.id] = 'ok';
      } catch (e2) { console.warn('audio bed failed', a.id, e2); this.status[a.id] = 'error'; }
    }
    this._emit(); this.applyArea(2.5);
  }
  setArea(area) { this.area = area; this.applyArea(1.6); }
  target(a) { if (this.paused) return 0; return this.manual ? (a.id === this.manual ? 0.95 : 0) : (a.areas[this.area] ?? 0) * 0.8; }
  applyArea(tc = 1.2) { if (!this.ctx) return; this.beds.forEach((b) => { const t = this.target(b.a);
    if (b.g) b.g.gain.setTargetAtTime(t, this.ctx.currentTime, tc);
    else { clearInterval(b.iv); b.iv = setInterval(() => { b.v += (t - b.v) * 0.12; if (Math.abs(t - b.v) < 0.01) { b.v = t; clearInterval(b.iv); } b.el.volume = Math.max(0, Math.min(1, b.v)); }, 80); } }); }
  // ---- playlist: manual = id of the chosen track (null = automatic mix by area)
  select(id) { this.manual = id; this.paused = false; this.applyArea(0.6); this._emit(); }
  auto() { this.manual = null; this.paused = false; this.applyArea(1.2); this._emit(); }
  togglePause() { this.paused = !this.paused; this.applyArea(0.4); this._emit(); }
  step(dir) { const list = this.tracks().filter((t) => this.status[t.id] === 'ok'); if (!list.length) return; const i = list.findIndex((t) => t.id === this.manual); this.select(list[(i + dir + list.length * 2) % list.length].id); }
  setVolume(v) { this.prefs.volume = v; this.apply(); }
  setMuted(m) { this.prefs.muted = m; this.apply(); }
  apply() { if (this.master) this.master.gain.setTargetAtTime(this.prefs.muted ? 0 : this.prefs.volume, this.ctx.currentTime, 0.15); }
  duck(on) { if (this.amb) this.amb.gain.setTargetAtTime(on ? 0.35 : 0.8, this.ctx.currentTime, 0.8); }
  // ---- synthetic effects (soft, placeholders until real recordings are supplied; listed in ASSET_MANIFEST)
  _noise(dur) { const b = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = this.ctx.createBufferSource(); s.buffer = b; return s; }
  _env(g, t, a, peak, d) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  door() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const n = this._noise(1.6), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(180, t); f.frequency.linearRampToValueAtTime(330, t + 1.2); n.connect(f); f.connect(g); g.connect(this.sfx); this._env(g, t, 0.25, 0.35, 1.2); n.start(t); n.stop(t + 1.6);
    const o = c.createOscillator(), og = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(118, t + 1.1); lp.type = 'lowpass'; lp.frequency.value = 400; o.connect(lp); lp.connect(og); og.connect(this.sfx); this._env(og, t, 0.3, 0.1, 1.0); o.start(t); o.stop(t + 1.5);
    this.tone(196, t + 1.3, 0.4, 0.04); }
  tone(freq, when, dur = 0.5, peak = 0.08, type = 'sine') { if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; o.connect(g); g.connect(this.sfx); this._env(g, when, 0.01, peak, dur); o.start(when); o.stop(when + dur + 0.1); }
  tap() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(520, t, 0.18, 0.04); this.tone(780, t + 0.03, 0.2, 0.025); }
  page() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = this._noise(0.4), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 2200; n.connect(f); f.connect(g); g.connect(this.sfx); this._env(g, t, 0.05, 0.12, 0.25); n.start(t); n.stop(t + 0.4); }
  chime() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(880, t, 1.6, 0.07); this.tone(1318.5, t + 0.18, 1.8, 0.05); this.tone(1760, t + 0.4, 1.4, 0.025); }
  paper() { this.page(); }
}
