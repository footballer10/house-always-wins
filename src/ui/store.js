// Saved data is a bonus. If the browser blocks it, everything still works in memory.
const mem = {};
export function load(k) { try { return localStorage.getItem('haw.' + k) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } }
export function save(k, v) { mem[k] = v; try { localStorage.setItem('haw.' + k, v); } catch { /* blocked */ } }
export function drop(k) { delete mem[k]; try { localStorage.removeItem('haw.' + k); } catch { /* blocked */ } }
