// First-person walker: bottom-centre joystick (move), drag anywhere else (look), tap (interact), collision.
// A short camera tween (goTo) is kept only for close-ups of objects (book, notebook, letter ...).
import * as THREE from 'three';
import { clamp, easeInOut } from './utils/rng.js';

const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export const poseOf = (pos, look) => { const dx = look[0] - pos[0], dy = look[1] - pos[1], dz = look[2] - pos[2]; return { pos: new THREE.Vector3(...pos), yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };

export const EYE = 1.6, RADIUS = 0.3, SPEED = 2.1;

/** World collision: union of walkable rectangles minus blockers (circles, boxes, custom tests). Pure data, easy to test. */
export class Collision {
  constructor() { this.walk = []; this.blockers = []; }
  rect(x0, z0, x1, z1, id = '') { this.walk.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), id, on: true }); return this.walk[this.walk.length - 1]; }
  circle(x, z, r) { this.blockers.push({ t: 'c', x, z, r }); }
  box(x0, z0, x1, z1) { this.blockers.push({ t: 'b', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) }); }
  fn(f) { this.blockers.push({ t: 'f', f }); }
  /** true if a body of radius `r` standing at (x,z) is allowed */
  free(x, z, r = RADIUS) {
    let inside = false;
    for (const w of this.walk) { if (w.on && x >= w.x0 + r && x <= w.x1 - r && z >= w.z0 + r && z <= w.z1 - r) { inside = true; break; } }
    if (!inside) {
      // a point may straddle two overlapping rectangles (doorways): accept when the four corners are each inside some rectangle
      const pts = [[x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]];
      inside = pts.every(([px, pz]) => this.walk.some((w) => w.on && px >= w.x0 && px <= w.x1 && pz >= w.z0 && pz <= w.z1));
    }
    if (!inside) return false;
    for (const b of this.blockers) {
      if (b.t === 'c') { const dx = x - b.x, dz = z - b.z, rr = r + b.r; if (dx * dx + dz * dz < rr * rr) return false; }
      else if (b.t === 'b') { if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false; }
      else if (b.f(x, z, r)) return false;
    }
    return true;
  }
  /** Slide along obstacles: try the full move, then each axis on its own. */
  move(x, z, dx, dz, r = RADIUS) {
    if (this.free(x + dx, z + dz, r)) return [x + dx, z + dz];
    if (dx && this.free(x + dx, z, r)) return [x + dx, z];
    if (dz && this.free(x, z + dz, r)) return [x, z + dz];
    return [x, z];
  }
}

export class Walker {
  constructor(camera, dom, { onTap, collision, joy }) {
    this.cam = camera; this.dom = dom; this.onTap = onTap; this.col = collision; this.yaw = 0; this.pitch = 0;
    this.tween = null; this.locked = true; this.look = null; this.down = null; this.joy = { x: 0, y: 0 }; this.keys = new Set(); this.moving = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; camera.rotation.order = 'YXZ';
    dom.addEventListener('pointerdown', (e) => {
      if (this.look) return; this.down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      if (this.locked || this.tween) return; try { dom.setPointerCapture(e.pointerId); } catch { /* ignore */ } this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    dom.addEventListener('pointermove', (e) => {
      if (!this.look || e.pointerId !== this.look.id) return; const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y; this.look.x = e.clientX; this.look.y = e.clientY;
      if (this.down) this.down.moved += Math.abs(dx) + Math.abs(dy);
      const s = 0.0048; this.yaw += dx * s; this.pitch = clamp(this.pitch + dy * s, -1.0, 0.9);
    });
    const up = (e) => { const d = this.down; if (!d || d.id !== e.pointerId) return; this.down = null; if (this.look?.id === e.pointerId) this.look = null; if (d.moved < 10 && performance.now() - d.t < 600) this.onTap(e.clientX, e.clientY); };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', (e) => { if (this.look?.id === e.pointerId) this.look = null; if (this.down?.id === e.pointerId) this.down = null; });
    this.bindJoystick(joy); this.bindKeys();
  }
  bindJoystick(joy) {
    const base = joy, knob = joy.querySelector('.knob'); let id = null, cx = 0, cy = 0; const R = 46;
    const set = (e) => { let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; } knob.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.hypot(dx, dy) / R; const k = m < 0.12 ? 0 : (m - 0.12) / 0.88; this.joy.x = m ? (dx / (m * R)) * k : 0; this.joy.y = m ? (dy / (m * R)) * k : 0; };
    base.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); e.stopPropagation(); id = e.pointerId; try { base.setPointerCapture(id); } catch { /* synthetic or already released */ } const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; base.classList.add('on'); set(e); });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    const end = (e) => { if (e.pointerId !== id) return; id = null; this.joy.x = this.joy.y = 0; knob.style.transform = ''; base.classList.remove('on'); };
    base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end); base.addEventListener('lostpointercapture', end);
  }
  bindKeys() {
    addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { this.keys.add(k); } });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase())); addEventListener('blur', () => this.keys.clear());
  }
  get pos() { return this.cam.position; }
  place(x, z, yaw, pitch = 0) { this.cam.position.set(x, EYE, z); this.yaw = yaw; this.pitch = pitch; this.apply(); }
  snap(pos, look) { const p = poseOf(pos, look); this.cam.position.copy(p.pos); this.yaw = p.yaw; this.pitch = p.pitch; this.apply(); }
  pose() { return { pos: this.cam.position.clone(), yaw: this.yaw, pitch: this.pitch }; }
  goTo(pos, look, dur = 1.5) { return this.tweenTo(poseOf(pos, look), dur); }
  tweenTo(p, dur = 1.5) {
    if (this.reduced) dur = 0.01; this.look = null;
    return new Promise((res) => { this.tween = { t: 0, dur, from: this.pose(), to: p, res }; });
  }
  update(dt) {
    if (this.tween) {
      const tw = this.tween; tw.t += dt; const k = easeInOut(Math.min(1, tw.t / tw.dur));
      this.cam.position.lerpVectors(tw.from.pos, tw.to.pos, k); this.yaw = tw.from.yaw + angDiff(tw.from.yaw, tw.to.yaw) * k; this.pitch = tw.from.pitch + (tw.to.pitch - tw.from.pitch) * k;
      if (tw.t >= tw.dur) { this.tween = null; tw.res(); }
    } else if (!this.locked) {
      let jx = this.joy.x, jy = this.joy.y; const K = this.keys;
      if (K.has('w') || K.has('arrowup')) jy -= 1; if (K.has('s') || K.has('arrowdown')) jy += 1; if (K.has('a')) jx -= 1; if (K.has('d')) jx += 1; if (K.has('arrowleft')) this.yaw -= dt * 1.8; if (K.has('arrowright')) this.yaw += dt * 1.8;
      const m = Math.min(1, Math.hypot(jx, jy)); this.moving = m;
      if (m > 0.01) {
        const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw); const n = Math.hypot(jx, jy);
        const vx = (rx * jx - fx * jy) / n, vz = (rz * jx - fz * jy) / n; const step = SPEED * m * dt;
        const [nx, nz] = this.col.move(this.cam.position.x, this.cam.position.z, vx * step, vz * step); this.cam.position.x = nx; this.cam.position.z = nz;
        this.bob = (this.bob || 0) + dt * 7.5 * m;
      }
      this.cam.position.y = EYE + (this.moving > 0.01 && !this.reduced ? Math.sin(this.bob) * 0.012 : 0);
    }
    this.apply();
  }
  apply() { this.cam.rotation.set(this.pitch, this.yaw, 0); }
  resize(w, h) { this.cam.aspect = w / h; const a = w / h; this.cam.fov = a < 1 ? clamp(74 + (1 - a) * 18, 74, 84) : 66; this.cam.updateProjectionMatrix(); }
}
