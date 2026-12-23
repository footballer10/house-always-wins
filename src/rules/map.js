// The map of one floor: rows of stops joined by paths that never cross.
import { shuffle, int, next, pick } from './rng.js';
const ROWS = [
  ['fight', 'fight'],
  ['fight', 'event', 'fight'],
  ['shop', 'fight', 'event'],
  ['elite', 'fight', 'rest'],
  ['fight', 'event', 'fight'],
  ['rest', 'shop', 'rest'],
  ['boss'],
];
export const LAST_ROW = ROWS.length - 1;
export function makeMap(r) {
  const rows = ROWS.map((types, row) => shuffle(r, 'map', [...types]).map((type, i) => ({ row, i, type, to: [] })));
  if (next(r, 'map') < 0.5) pick(r, 'map', rows[4].filter(n => n.type === 'fight')).type = 'elite';
  for (let row = 0; row < LAST_ROW; row++) {
    const a = rows[row], b = rows[row + 1];
    let i = 0, j = 0;
    for (;;) {
      a[i].to.push(j);
      if (i === a.length - 1 && j === b.length - 1) break;
      if (i === a.length - 1) j++;
      else if (j === b.length - 1) i++;
      else { const k = int(r, 'map', 4); if (k === 0) i++; else if (k === 1) j++; else { i++; j++; } }
    }
  }
  return rows;
}
/** Stops you can go to now. */
export function openStops(r) {
  if (!r.at) return r.map[0].map(n => n.i);
  return r.at.row >= LAST_ROW ? [] : r.map[r.at.row][r.at.i].to;
}
