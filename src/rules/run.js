// A whole run: three floors, each a map of stops. Everything the player can do goes
// through act(run, action), so a person, a test or the computer player use the same door.
import { CFG } from './config.js';
import { CARDS, spec, poolFor, starterFor } from './cards/index.js';
import { CHARMS, charmPool } from './charms.js';
import { ENEMIES, ZONES } from './enemies.js';
import { EVENTS } from './events.js';
import { HEROES } from './heroes.js';
import { makeMap, openStops, LAST_ROW } from './map.js';
import { hashSeed, shuffle, pick, int, next } from './rng.js';
import { startFight, playCard, placeBet, bribe, endTurn, mod, has } from './combat.js';

export function newRun(seed, { hero = 'sharp', tutorial = false, level = 0, locked = [], daily = null } = {}) {
  const h = hashSeed(seed), H = HEROES[hero];
  const r = {
    v: 2, seed: String(seed), rng: { fight: h, loot: h ^ 0x9e3779b9, map: h ^ 0x51ed270b }, tutorial, lesson: tutorial, hero, level, locked, daily,
    hp: H.hp, maxHp: H.hp, chips: H.chips, heat: 0, nextUid: 1, zone: 0, map: null, at: null,
    deck: [], charms: [], fights: 0, removals: 0, screen: 'map', queue: [], offer: null, paid: 0, combat: null, enc: null, seenEvents: [], events: [],
    stats: { turns: 0, bets: 0, betsWon: 0, bestMult: 0, tricks: 0, damage: 0, taken: 0, bestHit: 0, topHeat: 0, killer: null, elites: 0, bosses: 0, spent: 0 },
  };
  for (const id of starterFor(hero)) addCard(r, id);
  r.map = makeMap(r);
  if (tutorial) { r.at = { row: 0, i: 0 }; r.map[0][0].type = 'fight'; begin(r, { ...ZONES[0].easy[0], kind: 'fight' }); }
  return r;
}
export function addCard(r, id, up) { r.deck.push({ uid: r.nextUid++, id, ...(up && { up: true }) }); }
export function addCharm(r, id) { r.charms.push(id); CHARMS[id].gain?.(r); }

function begin(r, enc) { r.screen = 'fight'; startFight(r, enc); }
function encounter(r, kind) {
  const z = ZONES[r.zone];
  if (kind === 'boss') return { ...z.boss, kind };
  const list = kind === 'elite' ? z.elite : r.at.row < 2 ? z.easy : z.hard;
  const fresh = list.filter(e => !(r.met || []).includes(e.place));
  const e = pick(r, 'map', fresh.length ? fresh : list);
  (r.met ||= []).push(e.place);
  // fights further up a floor are a touch tougher
  return { ...e, kind, kHp: 1 + r.at.row * 0.03 };
}

/** How much Health your spare chips would take off the next boss. */
export const tollValue = r => Math.max(0, Math.floor((r.chips - CFG.tollKeep) / CFG.tollRate));

function advance(r) {
  const step = r.queue.shift();
  r.offer = null; r.result = null;
  if (!step) return void (r.screen = 'map');
  const [what, arg] = step;
  switch (what) {
    case 'card': r.screen = 'card'; r.offer = offerCards(r, arg); return;
    case 'charm': case 'bosscharm': {
      const list = shuffle(r, 'loot', charmPool(r, what === 'bosscharm')).slice(0, 3);
      if (!list.length) return advance(r);
      r.screen = 'charm'; r.offer = list; return;
    }
    case 'remove': case 'improve': case 'copy':
      if (what === 'improve' && !r.deck.some(k => !k.up)) return advance(r);
      r.screen = 'pick'; r.offer = what; return;
    case 'elite': return begin(r, encounter(r, 'elite'));
    case 'boss': return begin(r, encounter(r, 'boss'));
    case 'toll': if (tollValue(r) < 1) return advance(r); r.screen = 'toll'; return;
    case 'nextzone':
      r.zone++; r.at = null; r.map = makeMap(r); r.hp = Math.min(r.maxHp, r.hp + Math.round((r.maxHp - r.hp) * CFG.zoneHeal));
      r.screen = 'arrive'; return;
    default: r.screen = what;
  }
}
/** Three cards from three different suits. Bosses offer rare ones. */
function offerCards(r, how) {
  const pool = shuffle(r, 'loot', poolFor(r.hero, r.locked)), out = [];
  const wantRare = () => how === 'rare' || next(r, 'loot') < (how === 'elite' ? 0.3 : 0.1);
  for (let i = 0; i < 3; i++) {
    const rare = wantRare(), ok = id => !out.includes(id) && (['blade', 'shield', 'coin', 'trick'].includes(how) ? CARDS[id].suit === how : how === 'rare' || !out.some(o => CARDS[o].suit === CARDS[id].suit));
    const id = pool.find(x => ok(x) && !!CARDS[x].rare === rare) || pool.find(ok);
    if (id) out.push(id);
  }
  return out;
}
export const price = (r, kind) => mod(r, 'price', kind === 'remove' ? CFG.price.remove + r.removals * CFG.price.removeStep : CFG.price[kind]);
function stockShop(r) {
  const pool = shuffle(r, 'loot', poolFor(r.hero, r.locked)), cards = [];
  for (const suit of ['blade', 'shield', 'coin', 'trick']) { const id = pool.find(x => CARDS[x].suit === suit && !CARDS[x].rare); if (id) cards.push(id); }
  const rare = pool.find(x => CARDS[x].rare); if (rare) cards.push(rare);
  return [
    ...cards.map(id => ({ kind: 'card', id, price: price(r, CARDS[id].rare ? 'rare' : 'card') + int(r, 'loot', 5) })),
    ...shuffle(r, 'loot', charmPool(r, false)).slice(0, 2).map(id => ({ kind: 'charm', id, price: price(r, 'charm') + int(r, 'loot', 8) })),
    { kind: 'remove', price: price(r, 'remove') }, { kind: 'heal', price: price(r, 'heal') },
  ];
}
function doSteps(r, steps) {
  const later = [], got = [];
  for (const [what, n] of steps) {
    if (what === 'chips') { r.chips = Math.max(0, r.chips + n); got.push(`${n > 0 ? '+' : '-'}${Math.abs(n)} chips`); }
    else if (what === 'hp') { const was = r.hp; r.hp = Math.max(1, Math.min(r.maxHp, r.hp + n)); got.push(`${r.hp >= was ? '+' : '-'}${Math.abs(r.hp - was)} Health`); }
    else if (what === 'maxHp') { r.maxHp += n; r.hp = Math.min(r.maxHp, Math.max(1, n > 0 ? r.hp + n : r.hp)); got.push(`${n > 0 ? '+' : '-'}${Math.abs(n)} maximum Health`); }
    else if (what === 'heat') { r.heat = Math.max(0, Math.min(9, r.heat + n)); got.push(n > 0 ? `+${n} Heat` : 'Heat is gone'); }
    else if (what === 'randomCharm') { const id = pick(r, 'loot', charmPool(r, false)); if (id) { addCharm(r, id); got.push(`You get ${CHARMS[id].name}: ${CHARMS[id].text}`); } }
    else if (what === 'rareCard' || what === 'improvedCard') { const id = pick(r, 'loot', poolFor(r.hero, r.locked).filter(x => what === 'improvedCard' ? !CARDS[x].rare : CARDS[x].rare)); addCard(r, id, what === 'improvedCard'); got.push(`You get the card ${CARDS[id].name}${what === 'improvedCard' ? '+' : ''}`); }
    else later.push([what, n]);
  }
  r.queue.unshift(...later);
  return got;
}

export function act(r, a) {
  const inFight = r.screen === 'fight';
  switch (a.type) {
    case 'play': return inFight && playCard(r, a.hand, a.target);
    case 'bet': return inFight && placeBet(r, a.offer, a.stake);
    case 'bribe': return inFight && bribe(r);
    case 'end': return inFight && endTurn(r);
    case 'go': {
      if (r.screen !== 'map' || !openStops(r).includes(a.stop)) return false;
      const row = r.at ? r.at.row + 1 : 0, stop = r.map[row][a.stop];
      r.at = { row, i: a.stop }; stop.done = true;
      if (stop.type === 'fight' || stop.type === 'elite') begin(r, encounter(r, stop.type));
      else if (stop.type === 'boss') { r.queue = [['toll'], ['boss']]; advance(r); }
      else if (stop.type === 'shop') { r.screen = 'shop'; r.offer = stockShop(r); }
      else if (stop.type === 'event') {
        let ids = Object.keys(EVENTS).filter(e => !r.seenEvents.includes(e));
        if (!ids.length) { r.seenEvents = []; ids = Object.keys(EVENTS); }
        r.offer = pick(r, 'loot', ids); r.seenEvents.push(r.offer); r.screen = 'event'; r.result = null;
      } else r.screen = 'rest';
      return true;
    }
    case 'arrived': if (r.screen !== 'arrive') return false; r.screen = 'map'; return true;
    case 'leave': { // step away from a finished fight
      if (!inFight || !r.combat.over) return false;
      if (r.combat.over === 'lost') { r.screen = 'lost'; return true; }
      const kind = r.enc.kind;
      r.fights++; r.lesson = false;
      r.heat = Math.floor(r.heat / 2);
      const [base, extra] = CFG.loot[kind]; r.loot = base + int(r, 'loot', extra + 1) + r.zone * 3; r.chips += r.loot;
      if (kind === 'elite') r.stats.elites++;
      if (kind === 'boss') { r.stats.bosses++; if (r.zone === ZONES.length - 1) { r.screen = 'won'; return true; } }
      else if (!has(r, 'heart')) r.hp = Math.min(r.maxHp, r.hp + CFG.afterFightHeal);
      r.queue.push(...{ fight: [['card']], elite: [['card', 'elite'], ['charm']], boss: [['card', 'rare'], ['bosscharm'], ['nextzone']] }[kind]);
      advance(r);
      return true;
    }
    case 'card':
      if (r.screen !== 'card' || (a.pick !== null && !r.offer[a.pick])) return false;
      if (a.pick !== null) addCard(r, r.offer[a.pick]);
      advance(r); return true;
    case 'charm':
      if (r.screen !== 'charm' || !r.offer[a.pick]) return false;
      addCharm(r, r.offer[a.pick]); advance(r); return true;
    case 'heal':
      if (r.screen !== 'rest' || has(r, 'skeleton')) return false;
      r.hp = Math.min(r.maxHp, r.hp + restValue(r)); advance(r); return true;
    case 'practice': if (r.screen !== 'rest') return false; r.queue.unshift(['improve']); advance(r); return true;
    case 'pick': {
      if (r.screen !== 'pick') return false;
      const i = r.deck.findIndex(c => c.uid === a.uid), card = r.deck[i];
      if (a.uid === null && r.offer !== 'improve') { advance(r); return true; }
      if (!card || (r.offer === 'improve' && card.up) || (r.offer === 'remove' && r.deck.length <= 5)) return false;
      if (r.offer === 'improve') card.up = true;
      if (r.offer === 'remove') r.deck.splice(i, 1);
      if (r.offer === 'copy') addCard(r, card.id, card.up);
      advance(r); return true;
    }
    case 'buy': {
      const g = r.screen === 'shop' && r.offer[a.item];
      if (!g || g.sold || g.price > r.chips) return false;
      if (g.kind === 'heal' && r.hp >= r.maxHp) return false;
      if (g.kind === 'remove') { const i = r.deck.findIndex(c => c.uid === a.uid); if (i < 0 || r.deck.length <= 5) return false; r.deck.splice(i, 1); r.removals++; }
      r.chips -= g.price; r.stats.spent += g.price; g.sold = true;
      if (g.kind === 'card') addCard(r, g.id);
      if (g.kind === 'charm') addCharm(r, g.id);
      if (g.kind === 'heal') r.hp = Math.min(r.maxHp, r.hp + CFG.price.healN);
      return true;
    }
    case 'done': if (r.screen !== 'shop' && !(r.screen === 'event' && r.result)) return false; advance(r); return true;
    case 'choose': {
      const o = r.screen === 'event' && !r.result && EVENTS[r.offer].options[a.pick];
      if (!o || (o.need && r[o.need[0]] < o.need[1])) return false;
      let steps = o.steps, lucky = null;
      if (o.cost) r[o.cost[0]] += o.cost[1];
      if (o.odds) { lucky = next(r, 'loot') < o.odds; steps = lucky ? o.win : o.lose; }
      const got = doSteps(r, steps);
      if (got.length || lucky !== null) r.result = { got, lucky }; else advance(r);
      return true;
    }
    case 'toll':
      if (r.screen !== 'toll') return false;
      if (a.pay) { r.paid = tollValue(r); r.chips = CFG.tollKeep; }
      advance(r); return true;
  }
  return false;
}
export const restValue = r => (has(r, 'skeleton') ? 0 : Math.round(r.maxHp * CFG.restHeal));
export const score = r => r.fights * 10 + r.stats.elites * 15 + r.stats.bosses * 50 + r.stats.betsWon * 2 + (r.screen === 'won' ? 200 + r.hp : 0) + r.level * 25;

/** Fast deep copy for the computer player. */
export function cloneRun(v) {
  if (Array.isArray(v)) { const o = new Array(v.length); for (let i = 0; i < v.length; i++) o[i] = cloneRun(v[i]); return o; }
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = cloneRun(v[k]); return o; }
  return v;
}
void spec; void LAST_ROW; void ENEMIES;
