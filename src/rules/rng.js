// Seeded random numbers. A stream is just an integer kept in the game state,
// so a state can be copied, saved or replayed exactly.
export function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function next(state, stream) {
  const s = (state.rng[stream] = (state.rng[stream] + 0x6d2b79f5) >>> 0);
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (state, stream, n) => Math.floor(next(state, stream) * n);
export const pick = (state, stream, list) => list[int(state, stream, list.length)];
export function shuffle(state, stream, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(state, stream, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
