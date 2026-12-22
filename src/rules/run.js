// A whole run: fights with choices in between. Everything the player can do goes
// through act(run, action), so a person, a test or the computer player use the same door.
import { CFG } from './config.js';
import { STARTER, POOL, CARDS } from './cards.js';
import { CHARMS } from './charms.js';
import { FIGHTS } from './enemies.js';
import { hashSeed, shuffle } from './rng.js';
import { startFight, playCard, placeBet, bribe, endTurn } from './combat.js';

export function newRun(seed, { tutorial = false } = {}) {
  const h = hashSeed(seed);
  const r = {
    seed: String(seed), rng: { fight: h, loot: h ^ 0x9e3779b9 }, tutorial,
    hp: CFG.hp, maxHp: CFG.hp, chips: CFG.chips, heat: 0, nextUid: 1,
    deck: [], charms: [], fight: 0, screen: 'fight', offer: null, paid: 0, combat: null, events: [],
    stats: { turns: 0, bets: 0, betsWon: 0, bestMult: 0, tricks: 0, damage: 0, taken: 0, bestHit: 0, topHeat: 0, killer: null },
  };
  for (const id of STARTER) addCard(r, id);
  startFight(r);
  return r;
}
function addCard(r, id) { r.deck.push({ uid: r.nextUid++, id }); }

// What follows each fight, in order.
const AFTER = [['card'], ['card', 'charm'], ['card', 'rest'], ['card', 'charm'], ['card', 'toll'], []];

/** How much debt your spare chips would clear before the boss. */
export const tollValue = r => Math.max(0, Math.floor((r.chips - CFG.tollKeep) / CFG.tollRate));

function advance(r) {
  const step = r.queue.shift();
  if (step === 'card') r.offer = offerCards(r);
  else if (step === 'charm') r.offer = shuffle(r, 'loot', Object.keys(CHARMS).filter(c => !r.charms.includes(c))).slice(0, 3);
  else r.offer = null;
  if (step === 'toll' && tollValue(r) < 1) return advance(r);
  if (step) { r.screen = step; return; }
  r.fight++; r.screen = 'fight';
  startFight(r);
}
/** Three cards from three different suits. */
function offerCards(r) {
  const out = [];
  for (const id of shuffle(r, 'loot', [...POOL])) {
    if (!out.some(o => CARDS[o].suit === CARDS[id].suit)) out.push(id);
    if (out.length === 3) break;
  }
  return out;
}

export function act(r, a) {
  const inFight = r.screen === 'fight';
  switch (a.type) {
    case 'play': return inFight && playCard(r, a.hand, a.target);
    case 'bet': return inFight && placeBet(r, a.offer, a.stake);
    case 'bribe': return inFight && bribe(r);
    case 'end': return inFight && endTurn(r);
    case 'leave': { // step away from a finished fight
      if (!inFight || !r.combat.over) return false;
      if (r.combat.over === 'lost') { r.screen = 'lost'; return true; }
      if (r.fight === FIGHTS.length - 1) { r.screen = 'won'; return true; }
      r.heat = Math.floor(r.heat / 2);
      r.hp = Math.min(r.maxHp, r.hp + CFG.afterFightHeal);
      r.queue = [...AFTER[r.fight]];
      advance(r);
      return true;
    }
    case 'card':
      if (r.screen !== 'card' || (a.pick !== null && !r.offer[a.pick])) return false;
      if (a.pick !== null) addCard(r, r.offer[a.pick]);
      advance(r); return true;
    case 'charm':
      if (r.screen !== 'charm' || !r.offer[a.pick]) return false;
      r.charms.push(r.offer[a.pick]); advance(r); return true;
    case 'heal':
      if (r.screen !== 'rest') return false;
      r.hp = Math.min(r.maxHp, r.hp + CFG.restHeal); advance(r); return true;
    case 'improve': {
      const card = r.deck.find(c => c.uid === a.uid);
      if (r.screen !== 'rest' || !card || card.up) return false;
      card.up = true; advance(r); return true;
    }
    case 'toll':
      if (r.screen !== 'toll') return false;
      if (a.pay) { r.paid = tollValue(r); r.chips = CFG.tollKeep; }
      advance(r); return true;
  }
  return false;
}

/** Fast deep copy for the computer player. */
export function cloneRun(v) {
  if (Array.isArray(v)) { const o = new Array(v.length); for (let i = 0; i < v.length; i++) o[i] = cloneRun(v[i]); return o; }
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = cloneRun(v[k]); return o; }
  return v;
}
