// The computer player. It looks ahead within its own turn only, and does not peek
// at the order of the draw pile. Used for balance testing, never in the game itself.
import { act, cloneRun } from './run.js';
import { living, whyNot, canBet } from './combat.js';
import { spec, CARDS } from './cards.js';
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
  v += c.nerve * 4 + c.aura * 2.5 + c.nextEnergy * 3 + c.nextDraw * 2 + (c.lastBet === 'won' ? 1 : 0);
  for (const k of c.returning) v += 5 + 3 * k.plays;
  for (const k of c.discard) if (k.id === 'iou') v -= 2.5;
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
    if (r.hp > CFG.stakeHp + 4) out.push({ type: 'bet', offer: i, stake: { kind: 'hp' } });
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
const sig = r => { const c = r.combat; return [r.hp, r.chips, r.heat, c.energy, c.shield, c.echo, c.bet ? c.bet.type + c.bet.mult + c.bet.stake.kind : '', c.enemies.map(e => e.hp + ':' + e.shield + ':' + e.mark + ':' + e.shaken).join(), c.hand.map(k => k.id + (k.plays || '')).sort().join()].join('|'); };

/** Best sequence of actions for the rest of this turn. */
export function planTurn(r, style = {}) {
  const width = style.width || 10;
  const root = cloneRun({ ...r, events: null, audit: null });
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
      n.h = v + s.combat.energy * 2.5 + (s.combat.bet ? { hp: 15, chips: 10, card: 10 }[s.combat.bet.stake.kind] : 0);
      if (!s.combat.over) nextBeam.push(n);
    }
    nextBeam.sort((a, b) => b.h - a.h);
    beam = nextBeam.slice(0, depth ? width : width * 2);
  }
  return best.path;
}

// Rough card preferences, taken from how often decks with each card win.
export const TASTE = { hedge: 5, velvet: 3, pokerface: 5, felt: 5, lielow: 5, chipshot: 5, flick: 5, raise: 4, flurry: 4, whet: 4, talks: 4, spill: 4, tray: 4, sitout: 3, fan: 3, smoke: 5, loaded: 5, winner: 4, bigcut: 5, scratch: 2, hothands: 4, sleight: 3, palm: 3, riffle: 5, allin: 4, purse: 3, insure: 2, fix: 3, palms: 2, quickcut: 1 };
export function playRun(r, style = {}, rand = Math.random, onTurn) {
  r.events = null;
  let guard = 0;
  while (r.screen !== 'won' && r.screen !== 'lost' && guard++ < 3000) {
    if (r.screen === 'fight') {
      if (r.combat.over) { onTurn?.('fight', r); act(r, { type: 'leave' }); continue; }
      const path = planTurn(r, style);
      let replanned = false;
      for (const a of path) {
        const cards = r.combat.draw.length;
        if (!act(r, a)) break;
        onTurn?.(a, r);
        if (r.combat.over) break;
        if (r.combat.draw.length !== cards || a.type === 'bet' && r.combat.returning.length) { replanned = true; break; }
      }
      if (!replanned && !r.combat.over) act(r, { type: 'end' });
    } else if (r.screen === 'card') {
      const best = r.offer.map((id, i) => [style.randomPicks ? rand() : (style.only ? (CARDS[id].suit === style.only) * 50 : 0) + (TASTE[id] ?? 0) + rand() * 3, i]).sort((a, b) => b[0] - a[0])[0][1];
      act(r, { type: 'card', pick: best });
    } else if (r.screen === 'charm') act(r, { type: 'charm', pick: Math.floor(rand() * r.offer.length) });
    else if (r.screen === 'rest') {
      if (r.hp < r.maxHp * 0.6) act(r, { type: 'heal' });
      else {
        const c = r.deck.filter(k => !k.up).sort((a, b) => (TASTE[b.id] ?? 0) + (CARDS[b.id].cost || 0) * 0.01 - (TASTE[a.id] ?? 0) - (CARDS[a.id].cost || 0) * 0.01)[0];
        act(r, { type: 'improve', uid: c.uid });
      }
    } else if (r.screen === 'toll') act(r, { type: 'toll', pay: true });
  }
  return r;
}
