import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, act, cloneRun, tollValue } from '../src/rules/run.js';
import { CARDS, POOL, STARTER, spec } from '../src/rules/cards.js';
import { EFFECTS } from '../src/rules/effects.js';
import { ENEMIES } from '../src/rules/enemies.js';
import { incoming } from '../src/rules/combat.js';
import { playRun, planTurn } from '../src/rules/bot.js';
import { CFG } from '../src/rules/config.js';

const card = (id, extra) => ({ uid: Math.floor(Math.random() * 1e9), id, ...extra });
/** A fight with a chosen hand and one chosen bet on offer. */
function table(ids, bet) {
  const r = newRun('test');
  r.combat.hand = ids.map(id => card(id));
  if (bet) r.combat.offers = [bet];
  return r;
}
const dmg = n => ({ type: 'damage', p: { n }, mult: 2 });
const bet = (r, kind, hand) => act(r, { type: 'bet', offer: 0, stake: { kind, hand } });
const foe = r => r.combat.enemies[0];

test('the same seed and actions give the same run', () => {
  const go = () => { const r = newRun('same'); let i = 0; return JSON.stringify({ ...playRun(r, { width: 3 }, () => (i = (i * 7 + 3) % 10) / 10) }); };
  assert.equal(go(), go());
});
test('starting deck is 10 cards and every card is well formed', () => {
  assert.equal(STARTER.length, 10);
  assert.ok(POOL.length + 5 >= 30);
  for (const id in CARDS) for (const up of [false, true]) for (const f of spec({ id, up }).fx) assert.equal(typeof EFFECTS[f.op].text(f, f.n), 'string');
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
  assert.ok(bet(r, 'hp')); assert.equal(r.hp, CFG.hp - CFG.stakeHp);
  act(r, { type: 'play', hand: 0 }); assert.ok(r.combat.bet);
  act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.bet, null);
  assert.equal(r.hp, CFG.hp); assert.equal(foe(r).hp, hp - 12 - CFG.bloodPay * 2);
});
test('a chip bet returns the stake plus the payout, and a lost one is gone', () => {
  let r = table(['quickcut'], dmg(6)); bet(r, 'chips'); act(r, { type: 'play', hand: 0 });
  assert.equal(r.chips, CFG.chips + CFG.chipPay * 2);
  r = table(['cover'], dmg(6)); bet(r, 'chips'); act(r, { type: 'end' });
  assert.equal(r.chips, CFG.chips - CFG.stakeChips); assert.equal(r.combat.lastBet, 'lost');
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
  act(r, { type: 'end' }); assert.equal(r.heat, 10); assert.equal(foe(r).shield, CFG.guardShield);
  act(r, { type: 'end' }); assert.equal(r.heat, 8); assert.equal(kinds(), 'dice,guard,pitboss');
});
test('heat raises payouts', () => {
  const r = table(['quickcut'], dmg(6)); r.heat = 6; bet(r, 'chips'); assert.equal(r.combat.bet.mult, 4);
});
test('killing the last enemy ends the fight, sends guards home and returns an open stake', () => {
  const r = table(['sleeve', 'quickcut'], dmg(50)); r.heat = 4; bet(r, 'hp');
  act(r, { type: 'play', hand: 0 }); assert.equal(r.combat.enemies.length, 2);
  foe(r).hp = 1; act(r, { type: 'play', hand: r.combat.hand.findIndex(c => c.id === 'quickcut'), target: foe(r).id });
  assert.equal(r.combat.over, 'won'); assert.equal(r.hp, CFG.hp);
});
test('a thief gives stolen chips back when knocked out', () => {
  const r = table(['quickcut']); Object.assign(foe(r), { kind: 'nickel', hp: 1, stolen: 5 });
  act(r, { type: 'play', hand: 0 }); assert.equal(r.chips, CFG.chips + 5);
});
test('the boss flips once at half debt, and paying the toll lowers the debt', () => {
  const r = newRun('boss'); r.fight = 4; r.combat.over = 'won'; r.chips = 60;
  act(r, { type: 'leave' }); act(r, { type: 'card', pick: null }); assert.equal(r.screen, 'toll');
  const v = tollValue(r); act(r, { type: 'toll', pay: true });
  assert.equal(r.chips, CFG.tollKeep); assert.equal(foe(r).hp, ENEMIES.queen.hp - v);
  foe(r).hp = 146; r.combat.hand = [card('quickcut')]; act(r, { type: 'play', hand: 0 }); assert.equal(foe(r).flipped, true);
});
test('looking ahead never changes the real run, and saved runs load exactly', () => {
  const r = newRun('peek'); r.events = null; const before = JSON.stringify(r);
  planTurn(r); assert.equal(JSON.stringify(r), before);
  const copy = cloneRun(JSON.parse(before)); act(r, { type: 'end' }); act(copy, { type: 'end' }); assert.deepEqual(copy, r);
});
