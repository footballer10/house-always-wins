import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, act, cloneRun, tollValue, addCharm } from '../src/rules/run.js';
import { ALL_CARDS, CARDS, spec, starterFor, poolFor } from '../src/rules/cards/index.js';
import { EFFECTS } from '../src/rules/effects.js';
import { CHARMS } from '../src/rules/charms.js';
import { HEROES } from '../src/rules/heroes.js';
import { ENEMIES, ZONES } from '../src/rules/enemies.js';
import { EVENTS } from '../src/rules/events.js';
import { incoming, startFight, stakeHp, bloodPay, whyNot } from '../src/rules/combat.js';
import { makeMap, openStops, LAST_ROW } from '../src/rules/map.js';
import { STEPS, finishRun, lockedIds, freshMeta, dailyRun, heroOpen } from '../src/rules/unlocks.js';
import { playRun, planTurn } from '../src/rules/bot.js';
import { cardPay, enemyHit, moveOf } from '../src/rules/combat.js';
import { preview } from '../src/rules/preview.js';
import { CFG } from '../src/rules/config.js';

const card = (id, extra) => ({ uid: Math.floor(Math.random() * 1e9), id, ...extra });
/** A fight against one Snake Eyes with a chosen hand and one chosen bet on offer. */
function table(ids, bet, hero = 'sharp', enemies = ['dice']) {
  const r = newRun('test', { hero });
  r.at = { row: 0, i: 0 }; r.screen = 'fight';
  startFight(r, { place: 'Test', enemies, kind: 'fight' });
  r.combat.hand = ids.map(id => card(id));
  if (bet) { r.combat.offers = [bet]; r.combat.betsOpen = true; }
  return r;
}
const HP = HEROES.sharp.hp, CHIPS = HEROES.sharp.chips;
const dmg = n => ({ type: 'damage', p: { n }, mult: 2 });
const bet = (r, kind, hand) => act(r, { type: 'bet', offer: 0, stake: { kind, hand } });
const foe = r => r.combat.enemies[0];

test('the same seed and actions give the same run', () => {
  const go = () => { const r = newRun('same', { hero: 'seer' }); let i = 0; return JSON.stringify({ ...playRun(r, { width: 3 }, () => (i = (i * 7 + 3) % 10) / 10) }); };
  assert.equal(go(), go());
});
test('over 200 cards, four full decks, and everything is well formed', () => {
  assert.ok(ALL_CARDS.length >= 200);
  for (const h in HEROES) { assert.equal(starterFor(h).length, 10); assert.ok(poolFor(h).length >= 70); }
  for (const id in CARDS) for (const up of [false, true]) for (const f of spec({ id, up }).fx) assert.equal(typeof EFFECTS[f.op].text(f, f.n), 'string');
  for (const c of ALL_CARDS) if (!c.junk) assert.ok(c.up, c.id + ' can be improved');
  for (const z of ZONES) for (const e of [...z.easy, ...z.hard, ...z.elite, z.boss]) for (const k of e.enemies) for (const m of [...ENEMIES[k].loop, ...(ENEMIES[k].loop2 || [])]) assert.ok(ENEMIES[k].moves[m], k + ' ' + m);
  for (const s of STEPS) { for (const c of s.cards) assert.ok(CARDS[c]); assert.ok(CHARMS[s.charm]); }
});
test('every card can be played without breaking anything', () => {
  for (const c of ALL_CARDS) if (!c.junk) {
    const r = table([c.id, 'cover', 'cover'], { type: 'damage', p: { n: 999 }, mult: 2 }, c.hero === 'any' ? 'sharp' : c.hero, ['nickel', 'dime']);
    r.chips = 100; if (c.fx.some(f => EFFECTS[f.op].needsBet)) bet(r, 'chips');
    assert.ok(act(r, { type: 'play', hand: 0, target: 1 }), c.id);
    if (!r.combat.over) act(r, { type: 'end' });
    for (const v of [r.hp, r.chips, r.heat, r.combat.energy, r.combat.shield, ...r.combat.enemies.map(e => e.hp)]) assert.ok(Number.isFinite(v) && v >= 0, c.id);
  }
});
test('energy, damage, Mark and Shield add up', () => {
  const r = table(['scratch', 'quickcut', 'cover']), hp = foe(r).hp;
  act(r, { type: 'play', hand: 0 }); act(r, { type: 'play', hand: 0 }); act(r, { type: 'play', hand: 0 });
  assert.equal(foe(r).hp, hp - 9 - (6 + 2));
  assert.equal(r.combat.shield, 6); assert.equal(r.combat.energy, 0);
  const expect = r.hp - Math.max(0, incoming(r) - 6);
  act(r, { type: 'end' });
  assert.equal(r.hp, expect, 'the shown number is exactly what lands');
});
test('a health bet takes the stake first, then pays damage to everyone and gives it back', () => {
  const r = table(['quickcut', 'quickcut'], dmg(12)), hp = foe(r).hp;
  assert.ok(bet(r, 'hp')); assert.equal(r.hp, HP - stakeHp(r));
  act(r, { type: 'play', hand: 0 }); assert.ok(r.combat.bet);
  act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.bet, null);
  assert.equal(r.hp, HP); assert.equal(foe(r).hp, hp - 12 - bloodPay(r) * 2);
});
test('a chip bet returns the stake plus the payout, and a lost one is gone', () => {
  let r = table(['quickcut'], dmg(6)); bet(r, 'chips'); act(r, { type: 'play', hand: 0 });
  assert.equal(r.chips, CHIPS + CFG.chipPay * 2);
  r = table(['cover'], dmg(6)); bet(r, 'chips'); act(r, { type: 'end' });
  assert.equal(r.chips, CHIPS - CFG.stakeChips); assert.equal(r.combat.lastBet, 'lost');
});
test('a staked card comes back free and repeats; a lost one becomes an IOU for this fight only', () => {
  let r = table(['quickcut', 'bigcut'], dmg(6)); bet(r, 'card', 1); act(r, { type: 'play', hand: 0 });
  const back = r.combat.hand.at(-1); assert.deepEqual([back.id, back.free, back.plays], ['bigcut', true, 2]);
  const hp = foe(r).hp; act(r, { type: 'play', hand: 0 }); assert.equal(foe(r).hp, Math.max(0, hp - 48)); assert.equal(r.combat.energy, 2);
  r = table(['quickcut'], dmg(6)); const deck = r.deck.length; bet(r, 'card', 0); act(r, { type: 'end' });
  const all = [...r.combat.hand, ...r.combat.draw, ...r.combat.discard];
  assert.equal(all.filter(c => c.id === 'iou').length, 1); assert.equal(r.deck.length, deck);
});
test('bets close with the first card, and only one is allowed a turn', () => {
  const r = table(['quickcut', 'quickcut', 'cover'], dmg(30));
  act(r, { type: 'play', hand: 0 }); assert.equal(bet(r, 'hp'), false);
  const s = table(['quickcut', 'quickcut', 'cover'], dmg(6)); bet(s, 'hp'); assert.equal(bet(s, 'chips'), false);
  act(s, { type: 'play', hand: 0 }); assert.equal(bet(s, 'chips'), false);
});
test('take no damage and the exact-range bet settle at the right moment', () => {
  let r = table(['felt'], { type: 'block', p: { n: 8 }, mult: 2 }); bet(r, 'chips'); act(r, { type: 'play', hand: 0 }); assert.ok(r.combat.bet);
  act(r, { type: 'end' }); assert.equal(r.combat.lastBet, 'won');
  r = table(['chipshot', 'quickcut'], { type: 'blackjack', p: { n: 18, max: 21 }, mult: 3 }); bet(r, 'chips');
  act(r, { type: 'play', hand: 0 }); assert.ok(r.combat.bet, '18 to 21 is in range but the turn is not over');
  act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.lastBet, 'lost', '24 is a bust');
});
test('heat: guard at 6, Pit Boss at 10, once each, and clean turns cool', () => {
  const r = table(['sleeve', 'sleeve', 'sleeve', 'sleeve', 'sleeve']); r.maxHp = r.hp = 500;
  const kinds = () => r.combat.enemies.map(e => e.kind).join();
  act(r, { type: 'play', hand: 0 }); act(r, { type: 'play', hand: 0 }); assert.equal(kinds(), 'dice');
  act(r, { type: 'play', hand: 0 }); assert.equal(kinds(), 'dice,guard');
  act(r, { type: 'play', hand: 0 }); act(r, { type: 'play', hand: 0 }); assert.equal(kinds(), 'dice,guard,pitboss'); assert.equal(r.heat, 10);
  act(r, { type: 'end' }); assert.equal(r.heat, 10); assert.equal(foe(r).shield, CFG.guardShield[0]);
  act(r, { type: 'end' }); assert.equal(r.heat, 8); assert.equal(kinds(), 'dice,guard,pitboss');
});
test('heat raises payouts', () => {
  const r = table(['quickcut'], dmg(6)); r.heat = 6; bet(r, 'chips'); assert.equal(r.combat.bet.mult, 4);
});
test('killing the last enemy ends the fight, sends guards home and returns an open stake', () => {
  const r = table(['sleeve', 'quickcut'], dmg(50)); r.heat = 4; bet(r, 'hp');
  act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.enemies.length, 2);
  foe(r).hp = 1; act(r, { type: 'play', hand: r.combat.hand.findIndex(c => c.id === 'quickcut'), target: foe(r).id });
  assert.equal(r.combat.over, 'won'); assert.equal(r.hp, HP);
});
test('a bet that ends the fight pays something that lasts', () => {
  const end = (kind, mult, up) => { const r = table(['quickcut', 'cover'], { ...dmg(6), mult }); r.hp = 30; foe(r).hp = 1; r.deck[0].id = 'cover'; r.combat.hand[1] = { ...r.deck[0], up }; if (up) r.deck[0].up = true; bet(r, kind, 1); act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.over, 'won'); return r; };
  let r = end('hp', 2); assert.equal(r.hp, 30 + CFG.endHeal * 2); assert.equal(r.chips, CHIPS);
  r = end('chips', 2); assert.equal(r.chips, CHIPS + CFG.chipPay * 2);
  r = end('card', 3); assert.equal(r.deck[0].up, true); assert.equal(r.chips, CHIPS);
  r = end('card', 2); assert.ok(!r.deck[0].up); assert.equal(r.chips, CHIPS + CFG.chipPay * 2);
  r = end('card', 3, true); assert.equal(r.chips, CHIPS + CFG.chipPay * 3, 'already improved, so chips');
  // won back mid-turn, then the fight ends before it is played
  r = table(['quickcut', 'quickcut', 'cover'], { ...dmg(6), mult: 3 }); r.combat.hand[2] = { ...r.deck.find(k => k.id === 'cover') }; const uid = r.combat.hand[2].uid;
  bet(r, 'card', 2); act(r, { type: 'play', hand: 0 }); foe(r).hp = 1; act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.over, 'won'); assert.equal(r.deck.find(k => k.uid === uid).up, true);
});
test('a won card is strong but limited: 3 plays, never for once-a-fight cards, spare x pays chips', () => {
  const r = table(['quickcut'], null);
  assert.deepEqual(cardPay(r, card('fifthace'), 2), { plays: 2, chips: 0 });
  assert.deepEqual(cardPay(r, card('fifthace'), 5), { plays: 3, chips: 2 * CFG.extraChips });
  assert.equal(cardPay(r, card('whet'), 5).plays, 1);
  addCharm(r, 'cuff'); assert.equal(cardPay(r, card('fifthace'), 5).plays, 4); assert.equal(cardPay(r, card('fifthace'), 2).plays, 3); assert.equal(cardPay(r, card('whet'), 5).plays, 1);
});
test('a repeated Trick adds its Heat every time, and doubling skips once-a-fight cards', () => {
  let r = table(['smoke']); r.combat.hand[0].plays = 3; act(r, { type: 'play', hand: 0 }); assert.equal(r.heat, 3 * spec({ id: 'smoke' }).heat);
  r = table(['sleight', 'whet', 'quickcut']); const hp = foe(r).hp; for (const id of ['sleight', 'whet', 'quickcut']) act(r, { type: 'play', hand: r.combat.hand.findIndex(k => k.id === id) });
  assert.equal(r.combat.nerve, 2); assert.equal(foe(r).hp, hp - 16);
});
test('bets never pay more than the limit, however often they are raised', () => {
  const r = table(['raise', 'cover'], { ...dmg(99), mult: 5 }); bet(r, 'chips'); r.combat.hand[0].plays = 3; act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.bet.mult, CFG.maxMult);
});
test('high Heat makes every hit on you harder', () => {
  const r = table(['cover']), e = foe(r), f = moveOf(e).fx[0], calm = enemyHit(r, e, f); r.heat = CFG.heatGuard; assert.equal(enemyHit(r, e, f), calm + CFG.hotHit[0]);
});
test('no boss can be killed in one turn: it is untouchable once it turns', () => {
  const r = table(['bigcut', 'bigcut', 'cover'], null, 'sharp', ['queen']), e = foe(r); r.combat.nerve = 9999; r.combat.energy = 9;
  act(r, { type: 'play', hand: 0 }); act(r, { type: 'play', hand: 0 }); assert.equal(e.hp, Math.floor(e.maxHp / 2)); assert.equal(e.flipped, true);
  r.maxHp = r.hp = 999; act(r, { type: 'end' }); r.combat.hand = [card('bigcut')]; act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.over, 'won');
});
test('a thief gives stolen chips back when knocked out', () => {
  const r = table(['quickcut']); Object.assign(foe(r), { kind: 'nickel', hp: 1, stolen: 5 });
  act(r, { type: 'play', hand: 0 }); assert.equal(r.chips, CHIPS + 5);
});
test('the boss flips once at half debt, and paying the toll lowers the debt', () => {
  const r = newRun('boss'); r.at = { row: LAST_ROW - 1, i: 0 }; r.chips = 70;
  assert.ok(act(r, { type: 'go', stop: 0 })); assert.equal(r.screen, 'toll');
  const v = tollValue(r); act(r, { type: 'toll', pay: true });
  assert.equal(r.chips, CFG.tollKeep); assert.equal(foe(r).hp, foe(r).maxHp - v);
  foe(r).hp = Math.floor(foe(r).maxHp / 2) + 1; r.combat.hand = [card('quickcut')]; act(r, { type: 'play', hand: 0 }); assert.equal(foe(r).flipped, true);
});
test('every map can be walked: all stops reachable, none a dead end', () => {
  for (let i = 0; i < 300; i++) {
    const m = makeMap(newRun('map' + i));
    m.forEach((row, a) => row.forEach(n => {
      if (a < LAST_ROW) assert.ok(n.to.length > 0);
      if (a > 0) assert.ok(m[a - 1].some(p => p.to.includes(n.i)));
    }));
    for (let a = 0; a < LAST_ROW; a++) for (const p of m[a]) for (const q of m[a]) if (p.i < q.i) assert.ok(Math.max(...p.to) <= Math.min(...q.to), 'paths never cross');
  }
});
test('shops, events and rest stops do what they say', () => {
  const r = newRun('stops'); r.chips = 500;
  const goto = type => { for (let a = 0; a < LAST_ROW; a++) for (const n of r.map[a]) if (n.type === type) { const p = a && r.map[a - 1].findIndex(x => x.to.includes(n.i)); r.screen = 'map'; r.at = a ? { row: a - 1, i: p } : null; assert.ok(openStops(r).includes(n.i)); return act(r, { type: 'go', stop: n.i }); } };
  goto('shop'); assert.equal(r.offer.length, 9);
  const size = r.deck.length, chips = r.chips, cost = r.offer[0].price; assert.ok(act(r, { type: 'buy', item: 0 })); assert.equal(r.deck.length, size + 1); assert.equal(r.chips, chips - cost);
  assert.equal(act(r, { type: 'buy', item: 0 }), false, 'sold once'); act(r, { type: 'buy', item: 7, uid: r.deck[0].uid }); assert.equal(r.deck.length, size);
  assert.ok(act(r, { type: 'done' })); assert.equal(r.screen, 'map');
  goto('rest'); r.hp = 10; act(r, { type: 'heal' }); assert.ok(r.hp > 30); assert.equal(r.screen, 'map');
  for (const id in EVENTS) EVENTS[id].options.forEach((o, i) => { const q = newRun('ev' + id + i); q.chips = 100; q.at = { row: 1, i: 0 }; q.screen = 'event'; q.offer = id; assert.ok(act(q, { type: 'choose', pick: i }), id); assert.ok(['event', 'map', 'pick', 'card', 'fight'].includes(q.screen)); });
});
test('each character has their own trick', () => {
  let r = table(['brace'], null, 'bouncer'); r.maxHp = r.hp = 99; act(r, { type: 'end' }); assert.equal(r.combat.grudge, 1, 'one hit, one Grudge');
  r = table(['fanslap'], null, 'heiress'); r.combat.energy = 0; const had = r.chips; assert.equal(whyNot(r, r.combat.hand[0]), null); act(r, { type: 'play', hand: 0 }); assert.equal(r.chips, had - CFG.creditRate);
  r = table(['shawl', 'needle', 'needle'], dmg(6), 'seer'); act(r, { type: 'play', hand: 0 }); assert.ok(bet(r, 'chips'), 'bets stay open for one card');
  r = table(['shawl', 'needle', 'needle'], dmg(6), 'seer'); act(r, { type: 'play', hand: 0 }); act(r, { type: 'play', hand: 0 }); assert.equal(bet(r, 'chips'), false);
  r = table(['omenb'], null, 'seer'); const hp = foe(r).hp; act(r, { type: 'play', hand: 0 }); assert.equal(foe(r).hp, hp - 4); act(r, { type: 'end' }); assert.equal(foe(r).hp, hp - 18);
});
test('Heat past the top burns, so nothing can loop for free', () => {
  const r = table(['sleeve']); r.heat = 10; r.combat.guardCame = r.combat.bossCame = true; const hp = r.hp;
  act(r, { type: 'play', hand: 0 }); assert.equal(r.hp, hp - spec({ id: 'sleeve' }).heat * CFG.heatBurn);
});
test('unlocks add up, and the daily run is the same for everyone', () => {
  const r = newRun('u'); r.screen = 'won'; r.stats.bosses = 3; r.fights = 13; const { meta, news } = finishRun(null, r);
  assert.ok(news.length >= 3); assert.equal(meta.levels.sharp, 1); assert.ok(heroOpen(meta, 'seer')); assert.ok(lockedIds(meta).length < lockedIds(freshMeta()).length);
  const a = newRun(dailyRun('2027-01-02').seed, dailyRun('2027-01-02')), b = newRun(dailyRun('2027-01-02').seed, dailyRun('2027-01-02')); assert.deepEqual(a, b);
  addCharm(r, 'heart'); assert.equal(r.maxHp, HP + 25);
});
test('looking ahead never changes the real run, and saved runs load exactly', () => {
  const r = table(['quickcut', 'cover', 'sleeve'], dmg(6)); r.events = null; const before = JSON.stringify(r);
  planTurn(r); assert.equal(JSON.stringify(r), before);
  const copy = cloneRun(JSON.parse(before)); act(r, { type: 'end' }); act(copy, { type: 'end' }); assert.deepEqual(copy, r);
});
test('the number on a card is exactly what it then does, with any mix of charms and buffs', () => {
  let checked = 0;
  for (let k = 0; k < 60; k++) for (const c of ALL_CARDS) {
    if (c.junk) continue;
    const r = table([c.id, 'cover'], { ...dmg(999), mult: 2 }, c.hero === 'any' ? 'seer' : c.hero, k % 2 ? ['nickel', 'dime'] : [['queen', 'mirror', 'mask', 'piano'][(k / 2) % 4]]), q = r.combat;
    const pick = (n, m) => (k * 7 + n * 13) % m;
    r.charms = Object.keys(CHARMS).filter((_, i) => (i + k) % 4 === 0); r.heat = pick(1, 11); r.chips = 60 + pick(2, 90); r.hp = Math.max(30, r.maxHp - pick(3, 40));
    Object.assign(q, { nerve: pick(4, 5), rattled: pick(5, 3), echo: k % 5 === 0 ? 1 : 0, grudge: r.hero === 'bouncer' ? pick(6, 10) : 0, shield: pick(7, 20) });
    q.enemies.forEach((e, i) => { e.mark = pick(8 + i, 4); e.shield = pick(9 + i, 14); e.hp = Math.max(5, e.hp - pick(10, 40)); });
    if (k % 3 === 0) q.hand[0].plays = 3;
    if (c.fx.some(f => EFFECTS[f.op].needsBet)) bet(r, 'chips');
    if (whyNot(r, q.hand[0])) continue;
    const p = preview(r, q.hand[0].uid), foes = q.enemies.filter(e => e.hp > 0), aim = foes[pick(11, foes.length)], hp = aim.hp;
    r.events = []; act(r, { type: 'play', hand: 0, target: aim.id });
    const end = r.events.findIndex(e => e.t === 'betWon'), seen = end < 0 ? r.events : r.events.slice(0, end), hits = seen.filter(e => e.t === 'hit' && e.id === aim.id);
    assert.equal(p.foes[aim.id]?.n ?? 0, hits.reduce((n, e) => n + e.n, 0), c.id);
    if (hits.length) { assert.equal(p.foes[aim.id].lands, hp - hits.at(-1).hp, c.id); checked++; }
  }
  assert.ok(checked > 1500, 'checked ' + checked);
});
