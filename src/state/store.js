// Tiny state store. Persisted: audio prefs + current order only (try/catch: storage may be blocked).
import { PREP_MS } from './order.js';
const KEY = 'nehal.v1';
const listeners = new Set();
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const saved = load();
export const state = {
  area: 'entrance',
  entered: false,
  order: saved.order && !saved.order.collected && saved.order.readyAt - saved.order.startedAt === PREP_MS ? saved.order : null,
  audio: { muted: false, volume: 0.8, ...(saved.audio || {}) },
  discovered: new Set(saved.discovered || []),
  hiddenOpen: !!saved.hiddenOpen,
  seed: saved.seed || 0,
  guideSeen: !!saved.guideSeen,
};
export function set(patch) { Object.assign(state, patch); persist(); listeners.forEach((f) => f(state)); }
export function discover(id) { if (!state.discovered.has(id)) { state.discovered.add(id); persist(); } }
export function onChange(f) { listeners.add(f); return () => listeners.delete(f); }
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ order: state.order, audio: state.audio, discovered: [...state.discovered], hiddenOpen: state.hiddenOpen, seed: state.seed, guideSeen: state.guideSeen }));
  } catch { /* storage unavailable: experience still works */ }
}
