// The computer player. It looks ahead within its own turn only, and does not peek
// at the order of the draw pile. Used for balance testing, never in the game itself.
import { act, cloneRun } from './run.js';
import { openStops } from './map.js';
import { EVENTS } from './events.js';
import { living, whyNot, canBet, stakeHp } from './combat.js';
import { spec, CARDS } from './cards/index.js';
import { ENEMIES } from './enemies.js';
import { CFG } from './config.js';

function score(r) {
  const c = r.combat;
  if (c.over === 'lost' || r.hp <= 0) return -1000;
  let v = r.hp * (r.hp < 20 ? 1.35 : 1.1) + (r.hp < 20 ? 0 : 5) + r.chips * 0.22 - r.heat * 0.7;
  if (c.over === 'won') return v + 120;
  if (r.heat >= CFG.heatWatched) v -= 1.5;
  for (const e of living(r)) {
    const called = ENEMIES[e.kind].called;
    v -= (e.hp + Math.min(12, e.shield) * 0.5) * (called ? 0.4 : 0.55) + (called ? 6 : 9) + e.power * 2.5 - Math.min(5, e.mark) * 1.2;
  }
  for (const fx of c.omens) for (const f of fx) v += ({ hit: f.n * 0.5 * (f.all ? living(r).length : 1), shield: f.n * 0.6, draw: 2 * f.n, energy: 4 * f.n, chips: f.n * 0.2, cool: f.n, grudge: f.n * 1.4 })[f.op] || 1;
  v += c.grudge * 1.5 + c.income * 0.8 + c.grudgeAura * 4 - c.rattled;
  v += c.nerve * 4 + c.aura * 2.5 + c.nextEnergy * 3 + c.nextDraw * 2 + (c.lastBet === 'won' ? 1 : 0);
  for (const k of c.returning) v += 5 + 3 * k.plays;
  for (const k of c.discard) if (k.id === 'iou' || k.id === 'hangover') v -= 2.5;
  for (const k of c.hand) if (k.plays > 1) v -= 0;
  return v;
}
function endScore(r) {
  if (r.combat.over) return score(r);
  const e = cloneRun(r);
  e.peek = true;
  act(e, { type: 'end' });
  return score(e);
}
function options(r, style) {
  const c = r.combat, out = [];
  if (canBet(r) && !style.noBets) c.offers.forEach((o, i) => {
    if (r.hp > stakeHp(r) + 4) out.push({ type: 'bet', offer: i, stake: { kind: 'hp' } });
    if (r.chips >= CFG.stakeChips) out.push({ type: 'bet', offer: i, stake: { kind: 'chips' } });
    const seen = new Set();
    c.hand.forEach((k, h) => {
      if (spec(k).junk || seen.has(k.id + k.up)) return;
      seen.add(k.id + k.up);
      out.push({ type: 'bet', offer: i, stake: { kind: 'card', hand: h } });
    });
  });
  const seen = new Set(), foes = living(r);
  c.hand.forEach((k, h) => {
    const key = `${k.id}${k.up}${k.plays}`;
    if (seen.has(key) || whyNot(r, k)) return;
    seen.add(key);
    const s = spec(k);
    if (style.noTricks && s.suit === 'trick') return;
    if (s.targeted) for (const e of foes) out.push({ type: 'play', hand: h, target: e.id });
    else out.push({ type: 'play', hand: h });
  });
  if (!c.bribed && r.heat >= 2 && r.chips >= CFG.bribeCost) out.push({ type: 'bribe' });
  return out;
}
const sig = r => { const c = r.combat; return [r.hp, r.chips, r.heat, c.energy, c.shield, c.echo, c.grudge, c.freeNext, c.omens.length, c.spikes, c.bet ? c.bet.type + c.bet.mult + c.bet.stake.kind : '', c.enemies.map(e => e.hp + ':' + e.shield + ':' + e.mark + ':' + e.shaken).join(), c.hand.map(k => k.id + (k.plays || '')).sort().join()].join('|'); };

/** Best sequence of actions for the rest of this turn. */
export function planTurn(r, style = {}) {
  const width = style.width || 10;
  const root = cloneRun({ ...r, events: null, audit: null, map: null, deck: null });
  // Hide the real draw order.
  root.rng.fight = (root.rng.fight * 31 + 977) >>> 0;
  root.combat.draw.sort((a, b) => ((a.uid * 7919 + r.rng.fight) % 101) - ((b.uid * 7919 + r.rng.fight) % 101));
  let best = { v: endScore(root), path: [] }, beam = [{ s: root, path: [] }];
  for (let depth = 0; depth < 14 && beam.length; depth++) {
    const nextBeam = [], seen = new Set();
    for (const node of beam) for (const a of options(node.s, style)) {
      const s = cloneRun(node.s);
      if (!act(s, a)) continue;
      const k = sig(s);
      if (seen.has(k)) continue;
      seen.add(k);
      const v = endScore(s), n = { s, path: [...node.path, a], v };
      if (v > best.v + 1e-9) best = n;
      // A live bet looks bad until it is won, so give it room in the beam.
      n.h = v + s.combat.energy * 2.5 + (s.combat.bet ? { hp: 15, chips: 10, card: style.plan ? 24 : 10 }[s.combat.bet.stake.kind] : 0);
      // a cheat sees what a won card is worth before playing it
      if (style.plan) for (const k of s.combat.hand) if (k.plays > 1) n.h += Math.min(60, k.plays * (4 + 4 * spec(k).cost));
      if (!s.combat.over) nextBeam.push(n);
    }
    nextBeam.sort((a, b) => b.h - a.h);
    if (style.plan) { // keep the best few of every bet, so one safe bet cannot crowd out the rest
      const by = {}; beam = [];
      for (const n of nextBeam) { const b = n.path.find(a => a.type === 'bet'), k = b ? `${b.offer}${b.stake.kind}${b.stake.hand ?? ''}` : '-'; by[k] = (by[k] || 0) + 1; if (by[k] <= (depth < 4 ? 4 : 2) || beam.length < width) beam.push(n); if (beam.length >= width * 3) break; }
    } else beam = nextBeam.slice(0, depth ? width : width * 2);
  }
  return best.path;
}

// Rough card preferences, taken from how often decks with each card win.
export const TASTE = {};
/** Rough worth of a card from its own numbers; TASTE nudges it with what simulations taught. */
function worth(r, id) {
  const c = CARDS[id];
  let v = 3 + (TASTE[id] || 0) + (c.rare ? 1 : 0);
  const have = r.deck.filter(k => CARDS[k.id].suit === c.suit).length / r.deck.length;
  v += (0.3 - have) * 6;
  return v;
}
/** What the computer player does on any screen outside a fight. */
export function menuAction(r, style = {}, rand = Math.random) {
  return (style.plan && planned(r, style.plan)) || usual(r, style, rand);
}
/** Someone out to break the game: only takes what the plan wants, throws out starting cards, hunts charms. */
function planned(r, plan) {
  const want = id => { const i = plan.want.indexOf(id); return i < 0 ? 0 : plan.want.length - i; };
  const junk = () => r.deck.filter(k => !want(k.id)).sort((a, b) => (CARDS[b.id].starter ? 1 : 0) - (CARDS[a.id].starter ? 1 : 0) || (CARDS[b.id].suit === 'shield') - (CARDS[a.id].suit === 'shield'))[0];
  const best = list => list.filter(x => x[0] > 0).sort((a, b) => b[0] - a[0])[0]?.[1];
  switch (r.screen) {
    case 'card': { const i = best(r.offer.map((id, n) => [want(id), n])); return { type: 'card', pick: i ?? null }; }
    case 'charm': { const i = best(r.offer.map((id, n) => [plan.charms.length - plan.charms.indexOf(id) * (plan.charms.includes(id) ? 1 : 1e9), n])); return i === undefined ? null : { type: 'charm', pick: i }; }
    case 'shop': {
      const g = r.offer.map((o, item) => ({ o, item })).filter(({ o }) => !o.sold && o.price <= r.chips - 10);
      const rank = o => (o.kind === 'card' ? want(o.id) * 3 : o.kind === 'charm' ? (plan.charms.includes(o.id) ? 40 : 1) : o.kind === 'remove' ? (junk() && r.deck.length > 6 ? 12 : 0) : r.hp < r.maxHp * 0.5 ? 20 : 0);
      const i = best(g.map(({ o, item }) => [rank(o), item]));
      return i === undefined ? { type: 'done' } : { type: 'buy', item: i, uid: junk()?.uid };
    }
    case 'pick': {
      if (r.offer === 'remove') return r.deck.length <= 5 || !junk() ? null : { type: 'pick', uid: junk().uid };
      const k = r.deck.filter(c => !c.up).sort((a, b) => want(b.id) - want(a.id))[0];
      return k && want(k.id) ? { type: 'pick', uid: k.uid } : null;
    }
  }
  return null;
}
function usual(r, style, rand) {
  const top = list => list.sort((a, b) => b[0] - a[0])[0][1], hurt = r.hp / r.maxHp;
  switch (r.screen) {
    case 'card': {
      const best = top(r.offer.map((id, i) => [style.randomPicks ? rand() : (style.only ? (CARDS[id].suit === style.only) * 50 : 0) + worth(r, id) + rand() * 2.5, i]));
      return { type: 'card', pick: r.deck.length > 24 && !style.randomPicks ? null : best };
    }
    case 'charm': return { type: 'charm', pick: Math.floor(rand() * r.offer.length) };
    case 'arrive': return { type: 'arrived' };
    case 'map': {
      const row = r.at ? r.at.row + 1 : 0;
      const like = { fight: 3, elite: hurt > 0.65 ? 4 : -3, shop: r.chips > 45 ? 4 : 2, rest: hurt < 0.7 ? 6 : 3, event: 3.2, boss: 0 };
      return { type: 'go', stop: top(openStops(r).map(i => [like[r.map[row][i].type] + rand() * 1.5, i])) };
    }
    case 'shop': {
      const rank = { charm: 4, heal: 3, remove: 2, card: 1 };
      const wants = r.offer.map((g, item) => ({ g, item })).filter(({ g }) => !g.sold && g.price <= r.chips - 10 && (g.kind === 'charm' || (g.kind === 'heal' && hurt < 0.6) || (g.kind === 'card' && worth(r, g.id) > 3.6) || g.kind === 'remove')).sort((a, b) => rank[b.g.kind] - rank[a.g.kind]);
      if (!wants.length) return { type: 'done' };
      const weak = r.deck.find(k => CARDS[k.id].starter && !k.up && CARDS[k.id].suit === 'blade') || r.deck[0];
      return { type: 'buy', item: wants[0].item, uid: weak.uid };
    }
    case 'event': {
      if (r.result) return { type: 'done' };
      const ok = EVENTS[r.offer].options.map((o, i) => [o, i]).filter(([o]) => !o.need || r[o.need[0]] >= o.need[1]);
      return { type: 'choose', pick: ok[Math.floor(rand() * ok.length)][1] };
    }
    case 'pick': {
      if (r.offer === 'remove' && r.deck.length <= 5) return { type: 'pick', uid: null };
      const value = k => (CARDS[k.id].starter ? 0 : 3) + CARDS[k.id].cost;
      const list = r.deck.filter(k => r.offer !== 'improve' || !k.up).sort((a, b) => value(b) - value(a));
      return { type: 'pick', uid: (r.offer === 'remove' ? list.at(-1) : list[0]).uid };
    }
    case 'rest': return { type: hurt < 0.65 && !r.charms.includes('skeleton') ? 'heal' : 'practice' };
    case 'toll': return { type: 'toll', pay: true };
  }
}
export function playRun(r, style = {}, rand = Math.random, onTurn) {
  r.events = null;
  let guard = 0;
  while (r.screen !== 'won' && r.screen !== 'lost' && guard++ < 6000) {
    if (r.screen !== 'fight') { if (!act(r, menuAction(r, style, rand))) throw new Error('refused on ' + r.screen); continue; }
    if (r.combat.over) { onTurn?.('fight', r); act(r, { type: 'leave' }); continue; }
    let replanned = false;
    for (const a of planTurn(r, style)) {
      const cards = r.combat.draw.length;
      if (!act(r, a)) break;
      onTurn?.(a, r);
      if (r.combat.over) break;
      if (r.combat.draw.length !== cards || a.type === 'bet' && r.combat.returning.length) { replanned = true; break; }
    }
    if (!replanned && !r.combat.over) act(r, { type: 'end' });
  }
  return r;
}
