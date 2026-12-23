import shared from './shared.js';
import sharp from './sharp.js';
import bouncer from './bouncer.js';
import heiress from './heiress.js';
import seer from './seer.js';
import { H } from './kit.js';

export const SUITS = ['blade', 'shield', 'coin', 'trick'];
const tokens = [
  { id: 'iou', name: 'IOU', suit: 'junk', cost: 0, junk: true, fx: [], note: 'You lost a staked card. This took its place for the fight.' },
  { id: 'hangover', name: 'Hangover', suit: 'junk', cost: 1, junk: true, sober: true, burn: true, fx: [], art: 'glass 65 38 20|star 100 24', note: 'Does nothing. Pay 1 energy to be rid of it.' },
  { id: 'letter', name: 'Loose Knife', suit: 'blade', cost: 0, token: true, burn: true, art: 'knife 65 38 45', fx: [H(5)], up: { fx: [H(8)] } },
];
const list = [...sharp, ...shared, ...bouncer, ...heiress, ...seer, ...tokens];
export const CARDS = Object.fromEntries(list.map(c => [c.id, c]));
if (Object.keys(CARDS).length !== list.length) throw new Error('duplicate card id');
export const ALL_CARDS = list;
/** Cards a hero can be offered. `locked` ids are held back until unlocked. */
export const poolFor = (hero, locked = []) => list.filter(c => (c.hero === hero || c.hero === 'any') && !c.starter && !locked.includes(c.id)).map(c => c.id);
export const starterFor = hero => list.filter(c => c.hero === hero).flatMap(c => Array(c.starter || 0).fill(c.id));

const cache = new Map();
/** The working numbers of a card in play, with improvements applied. */
export function spec(card) {
  const key = card.up ? card.id + '+' : card.id;
  let s = cache.get(key);
  if (!s) {
    const base = CARDS[card.id];
    s = { heat: 0, pay: 0, ...base, ...(card.up ? base.up : {}) };
    s.targeted = s.fx.some(f => ['hit', 'mark', 'shake', 'sap', 'vent'].includes(f.op) && !f.all);
    s.title = base.name + (card.up ? '+' : '');
    cache.set(key, s);
  }
  return s;
}
