// The bets. Each entry decides whether it suits this turn (offer), how far along
// it is (progress) and whether it has been won or broken (check).
// `when` says at which moment an undecided bet is settled:
//   now   - can be won as you play; lost if your turn ends first
//   turn  - settled when you end your turn
//   round - settled after the enemies have moved
import { SUITS, spec } from './cards/index.js';
import { shuffle, next } from './rng.js';
import { CFG } from './config.js';
import { hitValue, bonusValue, incoming, living, whyNot, costOf } from './combat.js';

const suitName = { blade: 'Blade', shield: 'Shield', coin: 'Coin', trick: 'Trick' };
const most = by => Math.max(0, ...SUITS.map(s => by[s] || 0));
const kinds = by => SUITS.filter(s => by[s]).length;
const round = n => Math.max(1, Math.round(n));

// Two grades. Steady (x2): your hand can do it with a little room to spare.
// Bold (x3): it takes the whole turn, a lucky draw you set up, or real precision.
export const BETS = {
  damage: {
    title: p => `Deal ${p.n} or more damage`, when: 'now',
    offer: (r, x) => {
      if (x.reach.dmg < 7) return null;
      const bold = x.roll() < 0.5;
      const part = !bold ? 0.7 + 0.12 * x.roll() : x.stretch ? 1.05 + 0.2 * x.roll() : 0.95 + 0.05 * x.roll();
      return { p: { n: round(x.reach.dmg * part) }, mult: bold ? 3 : 2 };
    },
    progress: (t, p) => [t.dmg, p.n],
  },
  block: {
    title: () => 'Take no damage', when: 'round', safeUntilHit: true,
    offer: (r, x) => {
      const inc = incoming(r) - r.combat.shield;
      if (inc <= 0 || x.reach.shield < inc * (x.stretch ? 0.6 : 0.8)) return null;
      return { p: { n: inc }, mult: x.reach.shield >= inc ? 2 : 3 };
    },
    check: t => (t.hpLost > 0 ? 'lost' : null), settle: t => t.hpLost === 0,
    progress: (t, p, r) => [Math.min(r.combat.shield, incoming(r)), incoming(r)], unit: 'Shield',
  },
  suit: {
    title: p => `Play ${p.n} cards of one suit`, when: 'now',
    offer: (r, x) => {
      const m = x.reach.suit;
      if (m < (x.stretch ? 2 : 3)) return null;
      const n = Math.max(3, x.stretch && x.roll() < 0.4 ? m + 1 : m);
      return { p: { n }, mult: n > m ? 3 : 2 };
    },
    progress: (t, p) => [most(t.by), p.n],
  },
  many: {
    title: p => `Play ${p.n} cards`, when: 'now',
    offer: (r, x) => {
      const bold = x.stretch && x.roll() < 0.6, n = x.reach.count + (bold ? 1 : 0);
      return n < 4 ? null : { p: { n }, mult: bold ? 3 : 2 };
    },
    progress: (t, p) => [t.cards, p.n],
  },
  mix: {
    title: p => (p.n === 4 ? 'Play all four suits' : `Play ${p.n} different suits`), when: 'now',
    offer: (r, x) => {
      const k = x.reach.kinds, bold = x.stretch && k < 4 && x.roll() < 0.6, n = k + (bold ? 1 : 0);
      return n < 3 ? null : { p: { n }, mult: bold ? 3 : 2 };
    },
    progress: (t, p) => [kinds(t.by), p.n],
  },
  knockout: {
    title: () => 'Knock out an enemy', when: 'now',
    offer: (r, x) => {
      const low = Math.min(...living(r).map(e => e.hp + e.shield));
      if (x.reach.dmg < low * (x.stretch ? 0.75 : 0.9) || low < 4) return null;
      return { p: { n: 1 }, mult: x.reach.dmg >= low * 1.15 ? 2 : 3 };
    },
    progress: (t, p) => [t.kills, p.n],
  },
  blackjack: {
    title: () => 'Deal exactly 18 to 21 damage', when: 'turn',
    offer: (r, x) => (x.reach.dmg >= 18 ? { p: { n: 18, max: 21 }, mult: 3 } : null),
    check: (t, p) => (t.dmg > p.max ? 'lost' : null), settle: (t, p) => t.dmg >= p.n && t.dmg <= p.max,
    progress: (t, p) => [t.dmg, p.n],
  },
  noblade: {
    title: p => `Play ${p.n} cards, no Blades`, when: 'now',
    offer: (r, x) => {
      const others = x.reach.countNoBlade;
      if (!x.inHand.blade || others < (x.stretch ? 2 : 3)) return null;
      const n = Math.max(3, others + (x.stretch && x.roll() < 0.5 ? 1 : 0));
      return { p: { n }, mult: n > others ? 3 : 2 };
    },
    check: t => (t.by.blade ? 'lost' : null),
    progress: (t, p) => [t.cards, p.n],
  },
  bunker: {
    title: p => `Gain ${p.n} or more Shield`, when: 'now',
    offer: (r, x) => {
      if (x.reach.shield < 11) return null;
      const bold = x.stretch && x.roll() < 0.5;
      const n = round(x.reach.shield * (bold ? 1.2 : 0.85));
      return { p: { n }, mult: bold ? 3 : 2 };
    },
    progress: (t, p) => [t.shield, p.n],
  },
  bighit: {
    title: p => `Land one hit of ${p.n} or more`, when: 'now',
    offer: (r, x) => (x.reach.big < 12 || !x.stretch ? null : { p: { n: round(x.reach.big * 1.25) }, mult: 3 }),
    progress: (t, p) => [t.big, p.n],
  },
  cheat: {
    title: () => 'Play 2 Tricks', when: 'now',
    offer: (r, x) => (x.inHand.trick >= 2 || (x.inHand.trick === 1 && x.stretch) ? { p: { n: 2 }, mult: x.inHand.trick >= 2 ? 2 : 3 } : null),
    progress: (t, p) => [t.by.trick || 0, p.n],
  },
  both: {
    title: p => `Deal ${p.n} and gain ${p.s} Shield`, when: 'now',
    offer: (r, x) => {
      if (x.reach.dmg < 12 || x.reach.shield < 6) return null;
      const bold = x.roll() < 0.5, k = bold ? 0.62 : 0.45;
      return { p: { n: round(x.reach.dmg * k), s: round(x.reach.shield * k) }, mult: bold ? 3 : 2 };
    },
    progress: (t, p) => [Math.min(t.dmg, p.n) + Math.min(t.shield, p.s), p.n + p.s],
  },
  few: {
    title: p => `Deal ${p.n} damage with 2 cards or fewer`, when: 'now',
    offer: (r, x) => (x.reach.pair < 12 ? null : { p: { n: round(x.reach.pair * (x.roll() < 0.5 ? 0.8 : 1)) }, mult: 2 }),
    check: (t, p) => (t.cards > 2 && t.dmg < p.n ? 'lost' : null),
    progress: (t, p) => [t.dmg, p.n],
  },
  sandwich: {
    title: p => `Play ${suitName[p.a]}, ${suitName[p.b]}, ${suitName[p.a]} in a row`, when: 'now',
    offer: (r, x) => {
      const twos = SUITS.filter(s => x.inHand[s] >= 2);
      if (!twos.length || x.reach.count < 3) return null;
      const a = twos[Math.floor(x.roll() * twos.length)], others = SUITS.filter(s => s !== a && x.inHand[s]);
      return others.length ? { p: { a, b: others[Math.floor(x.roll() * others.length)] }, mult: 2 } : null;
    },
    progress: (t, p) => {
      const want = [p.a, p.b, p.a], q = t.seq;
      for (let i = 0; i + 3 <= q.length; i++) if (want.every((s, j) => q[i + j] === s)) return [3, 3];
      const n = q.length;
      return [n >= 2 && q[n - 2] === p.a && q[n - 1] === p.b ? 2 : n && q[n - 1] === p.a ? 1 : 0, 3];
    },
  },
  bust: {
    title: () => 'Empty your hand', when: 'now',
    offer: (r, x) => (x.reach.count >= r.combat.hand.length - 1 && r.combat.hand.length >= 4 ? { p: { n: 1 }, mult: x.reach.count >= r.combat.hand.length ? 2 : 3 } : null),
    progress: (t, p, r) => [t.cards && !r.combat.hand.length ? 1 : 0, 1],
  },
  burning: {
    title: p => `Reach ${p.n} Heat`, when: 'now',
    offer: (r, x) => (x.inHand.trick && r.heat < 9 && x.reach.heat > 0 ? { p: { n: Math.min(10, r.heat + x.reach.heat) }, mult: x.inHand.trick >= 2 ? 3 : 2 } : null),
    progress: (t, p, r) => [r.heat, p.n],
  },
};

export const freshTally = () => ({ cards: 0, by: {}, dmg: 0, shield: 0, big: 0, kills: 0, hpLost: 0, spent: 0, seq: [] });

/** What the current hand could manage on its own: the measure bets are set against. */
export function reach(r) {
  const c = r.combat, best = { dmg: 0, shield: 0, count: 0, suit: 0, kinds: 0, big: 0, countNoBlade: 0, pair: 0, heat: 0 };
  const enemies = living(r);
  const hand = c.hand.filter(k => !spec(k).junk).map(k => {
    const s = spec(k), plays = k.plays || 1;
    let dmg = 0, shield = 0, energy = 0, big = 0, mark = 0;
    for (const f of s.fx) {
      if (f.op === 'hit') {
        const one = hitValue(r, f, enemies[0]) + mark + (enemies.length === 1 ? enemies[0].mark : 0);
        big = Math.max(big, one);
        dmg += one * (f.times || 1) * (f.all ? enemies.length : 1);
      }
      if (f.op === 'shield') shield += f.n + bonusValue(r, f.bonus);
      if (f.op === 'energy') energy += f.n;
      if (f.op === 'vent') dmg += f.n * c.grudge * (f.all ? enemies.length : 1);
      if (f.op === 'burnheat') dmg += f.n * r.heat * enemies.length;
    }
    return { suit: s.suit, cost: costOf({ ...r, combat: { ...c, freeNext: 0 } }, k), heat: s.heat, pay: s.pay, dmg: dmg * plays, shield: shield * plays, energy: energy * plays, big };
  });
  for (let m = 1; m < 1 << hand.length; m++) {
    let heat = 0, cost = 0, energy = c.energy + (r.hero === 'heiress' ? Math.min(2, Math.floor(r.chips / 10)) : 0), dmg = 0, shield = 0, count = 0, pay = 0, big = 0;
    const by = {};
    for (let i = 0; i < hand.length; i++) if (m & (1 << i)) {
      const k = hand[i];
      cost += k.cost; energy += k.energy; dmg += k.dmg; shield += k.shield; pay += k.pay; heat += k.heat; count++;
      by[k.suit] = (by[k.suit] || 0) + 1; big = Math.max(big, k.big);
    }
    if (cost > energy || pay > r.chips) continue;
    if (count <= 2) best.pair = Math.max(best.pair, dmg);
    best.heat = Math.max(best.heat, heat); best.dmg = Math.max(best.dmg, dmg); best.shield = Math.max(best.shield, shield);
    best.count = Math.max(best.count, count); if (!by.blade) best.countNoBlade = Math.max(best.countNoBlade, count); best.suit = Math.max(best.suit, most(by));
    best.kinds = Math.max(best.kinds, kinds(by)); best.big = Math.max(best.big, big);
  }
  return best;
}

/** Heat makes the whole table richer. */
export const heatBonus = heat => (heat >= CFG.heatGuard ? 2 : heat >= CFG.heatWatched ? 1 : 0);

export function makeOffers(r) {
  const c = r.combat;
  if (r.lesson && c.turn <= 2) {
    return c.turn === 2 ? [{ type: 'damage', p: { n: 15 }, mult: 2 }] : [];
  }
  const inHand = { blade: 0, shield: 0, coin: 0, trick: 0 };
  for (const k of c.hand) if (spec(k).suit in inHand) inHand[spec(k).suit]++;
  const stretch = c.hand.some(k => !whyNot(r, k) && spec(k).fx.some(f => ['draw', 'twice', 'nerve', 'mark', 'token', 'fetch', 'free', 'hasten', 'polish'].includes(f.op) || f.bonus?.kind === 'bet' || f.bonus?.kind === 'played'));
  const x = { stretch, reach: reach(r), inHand, roll: () => next(r, 'fight') };
  const all = [];
  for (const type of Object.keys(BETS)) {
    const o = BETS[type].offer(r, x);
    if (o) all.push({ type, ...o });
  }
  shuffle(r, 'fight', all);
  // Prefer bets you did not just see, then mix one steady with one bold.
  const seen = c.lastOffers || [];
  all.sort((a, b) => seen.includes(a.type) - seen.includes(b.type));
  const picked = [];
  const take = f => { const i = all.findIndex(f); if (i >= 0 && picked.length < 3) picked.push(all.splice(i, 1)[0]); };
  take(o => o.mult === 2); take(o => o.mult === 3); take(() => true);
  c.lastOffers = picked.map(o => o.type);
  return picked.sort((a, b) => a.mult - b.mult);
}

export const betTitle = b => BETS[b.type].title(b.p);

/** Progress of a bet as { cur, goal } or null when there is nothing to count. */
export function betProgress(r, b) {
  const def = BETS[b.type];
  if (!def.progress) return null;
  const [cur, goal] = def.progress(r.combat.tally, b.p, r);
  return { cur, goal };
}

/** 'won' | 'lost' | null. moment: 'now' | 'turn' | 'round' | 'over' (fight finished). */
export function judge(r, moment) {
  const b = r.combat.bet, def = BETS[b.type], t = r.combat.tally;
  if (def.check) {
    const v = def.check(t, b.p, r);
    if (v) return v;
  }
  if (def.when === 'now') {
    const [cur, goal] = def.progress(t, b.p, r);
    if (cur >= goal) return 'won';
    return moment === 'turn' || moment === 'round' ? 'lost' : null;
  }
  if (moment === 'over') return def.settle(t, b.p, r) ? 'won' : null;
  if (moment === def.when) return def.settle(t, b.p, r) ? 'won' : 'lost';
  return null;
}
export { suitName };
