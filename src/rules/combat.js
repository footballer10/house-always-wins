// Fight rules. No visuals in here: every change is announced through emit(),
// which the screen turns into animation and the computer player ignores.
import { CFG } from './config.js';
import { spec, SUITS } from './cards/index.js';
import { ENEMIES, ZONES } from './enemies.js';
import { CHARMS } from './charms.js';
import { EFFECTS } from './effects.js';
import { makeOffers, freshTally, judge, heatBonus } from './bets.js';
import { shuffle, int } from './rng.js';

export const emit = (r, e) => { if (r.events) r.events.push(e); };
export const has = (r, charm) => r.charms.includes(charm);
export const living = r => r.combat.enemies.filter(e => e.hp > 0);
/** Let every charm that listens for this moment act. */
export function fire(r, moment, arg) { for (const c of r.charms) CHARMS[c].on?.[moment]?.(r, arg); }
/** Pass a number through every charm that changes it. */
export function mod(r, what, v) { for (const c of r.charms) if (CHARMS[c].mod?.[what]) v = CHARMS[c].mod[what](r, v); return v; }
export const stakeHp = r => CFG.stakeHp[r.zone];
export const bloodPay = r => CFG.bloodPay[r.zone];
export const chipPay = r => mod(r, 'chipPay', CFG.chipPay);
export const guardShield = r => CFG.guardShield[r.zone];
export const patience = r => mod(r, 'patience', CFG.patience);
const mainsLeft = r => r.combat.enemies.some(e => e.hp > 0 && !ENEMIES[e.kind].called);

// ---------- values ----------
export function bonusValue(r, b, target) {
  if (!b) return 0;
  const c = r.combat;
  switch (b.kind) {
    case 'bet': return c.bet ? b.n : 0;
    case 'won': return c.lastBet === 'won' ? b.n : 0;
    case 'streak': return b.n * c.betsWon;
    case 'played': return b.n * c.before;
    case 'tricks': return b.n * c.tricks;
    case 'first': return c.before === 0 ? b.n : 0;
    case 'empty': return c.energy <= 0 ? b.n : 0;
    case 'low': return target && target.hp <= target.maxHp / 2 ? b.n : 0;
    case 'heat': return b.n * r.heat;
    case 'grudge': return b.n * c.grudge;
    case 'omens': return b.n * c.omens.length;
    case 'hurt': return Math.floor((r.maxHp - r.hp) / b.per) * b.n;
    case 'chips': return Math.floor(r.chips / b.per) * b.n;
    case 'shield': return Math.floor(c.shield / b.per) * b.n;
  }
  return 0;
}
/** A hit before the target's own Mark is added. */
export function hitValue(r, f, target) {
  return Math.max(0, mod(r, 'hit', f.n + bonusValue(r, f.bonus, target) + r.combat.nerve - r.combat.rattled));
}
export function moveOf(e) { return ENEMIES[e.kind].moves[e.move]; }
export const hotHit = r => (r.heat >= CFG.heatGuard ? CFG.hotHit[r.zone] : 0);
export function enemyHit(r, e, f) {
  return Math.max(0, Math.round(f.n * e.k) + e.power + hotHit(r) + (f.perHeat || 0) * r.heat - e.shaken);
}
/** Enemy Shield and healing scale with the floor's health, gently. */
export const shieldOf = (e, f) => Math.round(f.n * (1 + (e.k - 1) * 1.6));
/** Total damage every enemy is about to deal, before your Shield. */
export function incoming(r) {
  let n = 0;
  for (const e of living(r)) for (const f of moveOf(e).fx) if (f.op === 'hit') n += enemyHit(r, e, f) * (f.times || 1);
  return n;
}
export const costOf = (r, card) => (card.free || (r?.combat?.freeNext && !spec(card).junk) ? 0 : spec(card).cost);
/** Chips the Heiress would pay to cover missing energy. */
export const creditFor = (r, card) => (r.hero === 'heiress' ? Math.max(0, costOf(r, card) - r.combat.energy) * CFG.creditRate : 0);

export function whyNot(r, card) {
  const s = spec(card), c = r.combat;
  if (c.before >= 40) return 'The dealer has seen enough this turn';
  if (s.junk && !s.sober) return 'An IOU cannot be played';
  const credit = creditFor(r, card);
  if (!credit && costOf(r, card) > c.energy) return 'Not enough energy';
  if (s.pay + credit > r.chips) return `Needs ${s.pay + credit} chips`;
  if (!c.bet && s.fx.some(f => EFFECTS[f.op].needsBet)) return 'Needs a live bet';
  if (c.bet && s.fx.some(f => EFFECTS[f.op].needsNoBet)) return 'You already have a live bet';
  return null;
}

// ---------- changes ----------
export function addChips(r, n) {
  r.chips = Math.max(0, r.chips + n);
  emit(r, { t: 'chips', now: r.chips, n });
}
export function changeHp(r, n, why) {
  const was = r.hp;
  r.hp = Math.max(0, Math.min(r.maxHp, r.hp + n));
  if (r.hp !== was) emit(r, { t: 'hp', now: r.hp, n: r.hp - was, why });
}
export const heal = (r, n) => changeHp(r, n, 'heal');
/** Damage to you that ignores Shield, from enemy traits. */
export function sting(r, n, id) {
  const lost = Math.min(r.hp, n);
  r.hp -= lost; r.combat.tally.hpLost += lost; r.stats.taken += lost;
  emit(r, { t: 'hurt', id, n, blocked: 0, lost, hp: r.hp, shield: r.combat.shield, sting: true });
  if (r.hp <= 0) lose(r, id);
}
function lose(r, id) {
  const c = r.combat;
  if (c.over) return;
  c.over = 'lost'; r.stats.killer = ENEMIES[c.enemies.find(e => e.id === id)?.kind]?.name || 'The house';
  emit(r, { t: 'dead' });
}
export function addGrudge(r, n) {
  const c = r.combat, was = c.grudge;
  if (r.hero !== 'bouncer') return;
  c.grudge = Math.min(10, c.grudge + n);
  if (c.grudge !== was) emit(r, { t: 'grudge', now: c.grudge });
}
export function gainShield(r, n) {
  const c = r.combat;
  c.shield += n; c.tally.shield += n;
  emit(r, { t: 'shield', now: c.shield, n });
}
export function hitEnemy(r, e, base, pierce) {
  if (e.hp <= 0) return;
  const c = r.combat, n = Math.max(0, base + (pierce ? 0 : e.mark));
  const shielded = pierce ? 0 : Math.min(e.shield, n);
  e.shield -= shielded;
  // A boss cannot be taken past half Health and killed in the same turn.
  const half = Math.floor(e.maxHp / 2), turning = ENEMIES[e.kind].loop2 && !e.flipped;
  const dealt = e.untouchable ? 0 : Math.min(turning ? Math.max(0, e.hp - half) : e.hp, n - shielded);
  const blocked = e.untouchable ? n : shielded;
  e.hp -= dealt;
  c.tally.dmg += n; c.tally.big = Math.max(c.tally.big, n);
  r.stats.damage += dealt; r.stats.bestHit = Math.max(r.stats.bestHit, n);
  emit(r, { t: 'hit', id: e.id, n, blocked, hp: e.hp, shield: e.shield, blood: pierce });
  if (e.hp <= 0) {
    c.tally.kills++;
    emit(r, { t: 'ko', id: e.id });
    if (e.stolen) addChips(r, e.stolen);
    if (e.held?.length) { c.discard.push(...e.held.splice(0)); emit(r, { t: 'freed', discard: c.discard.length }); }
    fire(r, 'ko', e);
  } else if (ENEMIES[e.kind].loop2 && !e.flipped && e.hp <= e.maxHp / 2) {
    e.flipped = true; e.step = 0; e.untouchable = c.phase === 'player';
    emit(r, { t: 'flip', id: e.id });
  }
}
export function draw(r, n) {
  const c = r.combat;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= CFG.handMax) return;
    if (!c.draw.length) {
      if (!c.discard.length) return;
      c.draw = shuffle(r, 'fight', c.discard); c.discard = [];
      emit(r, { t: 'reshuffle' });
    }
    const card = c.draw.pop();
    c.hand.push(card);
    emit(r, { t: 'draw', card: { ...card }, drawLeft: c.draw.length, discard: c.discard.length });
  }
}
/** Draw cards of one suit out of the draw pile. */
export function fetch(r, suit, n) {
  const c = r.combat;
  for (let i = 0; i < n && c.hand.length < CFG.handMax; i++) {
    const at = c.draw.findIndex(k => spec(k).suit === suit);
    if (at < 0) return;
    const card = c.draw.splice(at, 1)[0];
    c.hand.push(card);
    emit(r, { t: 'draw', card: { ...card }, drawLeft: c.draw.length, discard: c.discard.length });
  }
}
export function addHeat(r, n) {
  const over = r.heat + n - CFG.heatMax;
  if (n > 0 && over > 0 && !r.combat.over) sting(r, over * CFG.heatBurn);
  if (!n) return;
  r.heat = Math.min(CFG.heatMax, r.heat + n);
  r.stats.topHeat = Math.max(r.stats.topHeat, r.heat);
  emit(r, { t: 'heat', now: r.heat, n });
  const c = r.combat;
  if (r.heat >= CFG.heatGuard && !c.guardCame) { c.guardCame = true; spawn(r, 'guard', true); fire(r, 'guard'); }
  if (r.heat >= CFG.heatBoss && !c.bossCame) { c.bossCame = true; spawn(r, 'pitboss', true); }
}
export function coolHeat(r, n) {
  const was = r.heat;
  r.heat = Math.max(0, r.heat - n);
  if (was !== r.heat) emit(r, { t: 'heat', now: r.heat, n: r.heat - was });
}

export const fullHp = (r, kind, k = 1) => Math.round(ENEMIES[kind].hp * ZONES[r.zone].hp * (1 + 0.08 * (r.level || 0)) * k);
function spawn(r, kind, late) {
  const def = ENEMIES[kind], c = r.combat, z = ZONES[r.zone];
  let hp = fullHp(r, kind, c.kHp || 1);
  if (late) hp = mod(r, 'guardHp', hp);
  const e = { id: c.nextId++, kind, k: z.hit * (1 + 0.05 * (r.level || 0)) * (c.kHit || 1), hp, maxHp: hp, shield: Math.round((def.startShield || 0) * z.hp), mark: 0, shaken: 0, power: 0, step: 0, stolen: 0, held: [], move: null };
  c.enemies.push(e);
  chooseMove(e);
  if (late) emit(r, { t: 'arrive', enemy: { ...e } });
}
function chooseMove(e) {
  const def = ENEMIES[e.kind], loop = e.flipped ? def.loop2 : def.loop;
  e.move = loop[e.step++ % loop.length];
}

// ---------- bets ----------
export function canBet(r) {
  const c = r.combat;
  return !c.over && c.phase === 'player' && !c.bet && c.betsOpen && c.offers.length > 0;
}
export const betMult = (r, offer) => Math.min(CFG.maxMult, mod(r, 'mult', offer.mult + heatBonus(r.heat)));
/** What a won card stake is worth: how often the card plays, and chips for any x left over. */
export function cardPay(r, card, mult) {
  const most = card && spec(card).burn ? 1 : mod(r, 'cardPay', CFG.cardPlays), plays = Math.min(most, mod(r, 'cardPay', mult));
  return { plays, chips: Math.max(0, mult - Math.min(most, CFG.cardPlays)) * CFG.extraChips };
}
export function reopenBets(r) {
  const c = r.combat;
  if (c.over || c.bet) return;
  c.betsOpen = true; c.openUntil = c.before + 2; // the card doing this counts as one
  c.offers = makeOffers(r); c.betsOpen = c.offers.length > 0;
  emit(r, { t: 'offers', second: true });
}
export function placeBet(r, i, stake) {
  const c = r.combat, offer = c.offers[i];
  if (!canBet(r) || !offer) return false;
  const bet = { ...offer, mult: betMult(r, offer), stake: { kind: stake.kind } };
  if (stake.kind === 'hp') {
    if (r.hp <= stakeHp(r)) return false;
    bet.stake.n = stakeHp(r);
    changeHp(r, -stakeHp(r), 'stake');
  } else if (stake.kind === 'chips') {
    if (r.chips < CFG.stakeChips) return false;
    bet.stake.n = CFG.stakeChips;
    addChips(r, -CFG.stakeChips);
  } else if (stake.kind === 'card') {
    const card = c.hand[stake.hand];
    if (!card || spec(card).junk) return false;
    c.hand.splice(stake.hand, 1);
    bet.stake.card = card;
  } else return false;
  c.bet = bet; c.betsOpen = false; c.betsPlaced++; c.tally = freshTally();
  r.stats.bets++;
  emit(r, { t: 'bet', bet: { ...bet } });
  return true;
}
/** What a won bet pays when there is nobody left to hit: something that lasts beyond the fight. */
export function endPrize(r, kind, mult, card) {
  if (kind === 'hp') return { pay: 'heal', amount: CFG.endHeal * mult };
  // while the player is still choosing, there is no card yet
  const own = card && r.deck?.find(k => k.uid === card.uid);
  if (kind === 'card' && mult >= CFG.endImprove && (!card || (own && !own.up))) return { pay: 'improve', amount: 1 };
  return { pay: 'chips', amount: chipPay(r) * mult };
}
function giveEndPrize(r, { pay, amount }, card) {
  if (pay === 'heal') heal(r, amount);
  if (pay === 'chips') addChips(r, amount);
  if (pay === 'improve') r.deck.find(k => k.uid === card.uid).up = true;
}
export function settleBet(r, result) {
  const c = r.combat, b = c.bet;
  if (!b) return;
  c.bet = null; c.lastBet = result;
  r.audit?.(b, result);
  if (result === 'won') {
    r.stats.betsWon++; c.betsWon++; c.wonThisRound = true;
    r.stats.bestMult = Math.max(r.stats.bestMult, b.mult);
    const fightOver = !mainsLeft(r);
    const prize = fightOver && endPrize(r, b.stake.kind, b.mult, b.stake.card);
    const pay = prize ? prize.pay : b.stake.kind;
    const amount = prize ? prize.amount : pay === 'chips' ? chipPay(r) * b.mult : pay === 'hp' ? bloodPay(r) * b.mult : cardPay(r, b.stake.card, b.mult).plays;
    const extra = pay === 'card' ? cardPay(r, b.stake.card, b.mult).chips : 0;
    emit(r, { t: 'betWon', bet: b, pay, amount, extra });
    if (extra) addChips(r, extra);
    if (b.stake.kind === 'hp') changeHp(r, b.stake.n, 'stake');
    fire(r, 'betWon', b);
    if (b.stake.kind === 'chips') addChips(r, amount + b.stake.n);
    else if (prize) giveEndPrize(r, prize, b.stake.card);
    if (pay === 'hp') for (const e of living(r)) hitEnemy(r, e, amount, true);
    if (b.stake.kind === 'card' && !fightOver) {
      const card = { ...b.stake.card, free: true, plays: amount, prize: b.mult };
      if (c.phase === 'player' && c.hand.length < CFG.handMax) {
        c.hand.push(card);
        emit(r, { t: 'return', card: { ...card } });
      } else c.returning.push(card);
    }
    if (c.phase === 'player' && has(r, 'twoheaded') && !c.secondUsed && mainsLeft(r)) {
      c.secondUsed = true; c.betsOpen = true; c.openUntil = c.before + (r.hero === 'seer' ? 3 : 2); c.offers = makeOffers(r); c.betsOpen = c.offers.length > 0;
      emit(r, { t: 'offers', second: true });
    }
  } else if (result === 'push' || b.insured || (has(r, 'wishbone') && !c.wishUsed && (c.wishUsed = b.insured = true))) {
    emit(r, { t: 'betPush', bet: b, insured: !!b.insured });
    if (result !== 'push') c.lastBet = 'lost';
    if (b.stake.kind === 'hp') changeHp(r, b.stake.n, 'stake');
    if (b.stake.kind === 'chips') addChips(r, b.stake.n);
    if (b.stake.kind === 'card') c.discard.push(b.stake.card);
  } else {
    emit(r, { t: 'betLost', bet: b });
    if (b.stake.kind === 'card') { c.burned.push(b.stake.card); c.discard.push({ uid: r.nextUid++, id: 'iou' }); }
    fire(r, 'betLost', b);
    for (const e of living(r)) { const g = ENEMIES[e.kind].gloat; if (g) { e.power += g; emit(r, { t: 'power', id: e.id, now: e.power, n: g, gloat: true }); } }
  }
}
function checkBet(r, moment) {
  if (!r.combat.bet) return;
  const v = judge(r, moment);
  if (v) settleBet(r, v);
}

// ---------- the flow of a fight ----------
/** enc: { enemies, kind, place, line } */
export function startFight(r, enc) {
  const deck = r.deck.map(k => ({ ...k }));
  r.enc = enc;
  r.combat = {
    kind: enc.kind, hpIn: r.hp, turn: 0, phase: 'player', over: null, energy: 0, shield: 0, nerve: 0, aura: 0, echo: 0,
    grudge: 0, grudgeAura: 0, spikes: 0, rattled: 0, income: 0, freeNext: 0, holdShield: false, omens: [],
    draw: shuffle(r, 'fight', deck), hand: [], discard: [], burned: [], returning: [],
    enemies: [], nextId: 1, called: null, guardCame: false, bossCame: false, kHp: enc.kHp || 1, kHit: enc.kHit || 1,
    offers: [], lastOffers: [], bet: null, betsOpen: false, openUntil: 1, secondUsed: false, lastBet: null, wonThisRound: false, betsPlaced: 0, betsWon: 0,
    tally: freshTally(), before: 0, tricks: 0, bladesPlayed: 0, suits: {}, now: null, bribed: false, nextEnergy: 0, nextDraw: 0,
  };
  for (const kind of enc.enemies) spawn(r, kind);
  if (enc.enemies.length > 1) r.combat.enemies.forEach((e, i) => { if (e.kind === 'match') { e.step = i; chooseMove(e); } });
  if (r.lesson) stackTutorialDeck(r.combat);
  if (r.paid && ENEMIES[enc.enemies[0]].boss) {
    const boss = r.combat.enemies[0];
    boss.hp = Math.max(Math.floor(boss.maxHp / 2) + 1, boss.hp - r.paid); // the bar still shows the full amount
    r.paid = 0;
  }
  startTurn(r);
}
function stackTutorialDeck(c) {
  const order = ['quickcut', 'cover', 'quickcut', 'quickcut', 'cover', 'scratch', 'quickcut', 'sleeve', 'cover', 'pocket'];
  c.draw = order.map(id => { const i = c.draw.findIndex(k => k.id === id); return c.draw.splice(i, 1)[0]; }).reverse();
}
function startTurn(r) {
  const c = r.combat;
  c.turn++; c.phase = 'player'; r.stats.turns++;
  if (!c.holdShield) c.shield = 0;
  c.holdShield = false; c.spikes = 0; c.freeNext = 0;
  c.before = 0; c.tricks = 0; c.bladesPlayed = 0; c.suits = {}; c.rainbow = false; c.echo = 0; c.bribed = false; c.secondUsed = false; c.wonThisRound = false; c.now = null;
  c.openUntil = r.hero === 'seer' ? 2 : 1;
  c.tally = freshTally(); c.offers = []; c.betsOpen = false;
  c.energy = mod(r, 'energy', CFG.energy) + c.nextEnergy; c.nextEnergy = 0;
  emit(r, { t: 'turn', n: c.turn, energy: c.energy, shield: c.shield });
  if (c.turn === 1) fire(r, 'fightStart');
  fire(r, 'turnStart');
  if (c.pendingHeat) { addHeat(r, c.pendingHeat); c.pendingHeat = 0; }
  const caller = c.enemies.find(e => ENEMIES[e.kind].calls && e.hp > 0);
  c.called = null;
  if (caller) { c.called = SUITS[int(r, 'fight', 4)]; emit(r, { t: 'called', suit: c.called }); }
  if (c.aura) gainShield(r, c.aura);
  if (c.grudgeAura) addGrudge(r, c.grudgeAura);
  if (c.income) addChips(r, c.income);
  for (const fx of c.omens.splice(0)) { emit(r, { t: 'omenLands', n: c.omens.length }); for (const f of fx) if (mainsLeft(r) || f.op !== 'hit') EFFECTS[f.op].run(r, f, null); }
  if (finish(r)) return;
  for (const card of c.returning.splice(0)) { c.hand.push(card); emit(r, { t: 'return', card: { ...card } }); }
  draw(r, mod(r, 'draw', CFG.draw) + c.nextDraw); c.nextDraw = 0;
  c.tally = freshTally();
  c.offers = makeOffers(r); c.betsOpen = c.offers.length > 0;
  emit(r, { t: 'offers' });
}

export function playCard(r, i, targetId) {
  const c = r.combat, card = c.hand[i];
  if (c.over || c.phase !== 'player' || !card || whyNot(r, card)) return false;
  const s = spec(card);
  const target = c.enemies.find(e => e.id === targetId && e.hp > 0) || living(r)[0];
  if (c.before + 1 >= c.openUntil) c.betsOpen = false;
  const credit = creditFor(r, card), cost = costOf(r, card);
  if (c.freeNext && !card.free && !s.junk) c.freeNext--;
  c.energy = Math.max(0, c.energy - cost); c.tally.spent += cost;
  c.hand.splice(i, 1);
  let plays = card.plays || 1;
  if (c.echo && !s.burn) { plays += c.echo; c.echo = 0; }
  plays = Math.min(CFG.maxPlays, plays); c.hits = 0;
  emit(r, { t: 'play', uid: card.uid, card: { ...card }, energy: c.energy, target: s.targeted ? target.id : null, plays });
  if (s.pay + credit) addChips(r, -(s.pay + credit));
  c.now = s.suit;
  if (s.suit === 'trick') {
    c.tricks++; r.stats.tricks++;
    addHeat(r, mod(r, 'heat', s.heat));
  }
  if (c.called === s.suit) {
    const w = c.enemies.find(e => ENEMIES[e.kind].calls && e.hp > 0);
    if (w) { w.shield += ENEMIES[w.kind].calls; emit(r, { t: 'eshield', id: w.id, now: w.shield, n: ENEMIES[w.kind].calls, called: true }); }
  }
  for (const e of living(r)) {
    const d = ENEMIES[e.kind];
    if (d.copycat) { e.shield += d.copycat; emit(r, { t: 'eshield', id: e.id, now: e.shield, n: d.copycat }); }
    if (d.thorns && s.suit === 'blade') sting(r, d.thorns, e.id);
    const beat = e.flipped ? d.beat2 : d.beat;
    if (beat && (c.before + 1) % beat[0] === 0) sting(r, beat[1], e.id);
    if (c.over) return true;
  }
  if (s.suit === 'blade') c.bladesPlayed++;
  c.suits[s.suit] = 1; c.tally.seq.push(s.suit);
  c.tally.cards++; c.tally.by[s.suit] = (c.tally.by[s.suit] || 0) + 1;
  for (let p = 0; p < plays; p++) {
    if (p) {
      emit(r, { t: 'again', n: p + 1, of: plays });
      if (s.suit === 'trick') addHeat(r, mod(r, 'heat', s.heat)); // cheating again is still cheating
      if (c.over) return true;
    }
    for (const f of s.fx) {
      if (!mainsLeft(r) && f.op === 'hit') break;
      emit(r, { t: 'fx', i: s.fx.indexOf(f) });
      EFFECTS[f.op].run(r, f, target);
    }
  }
  c.now = null;
  fire(r, 'played', s);
  c.before++;
  const spent = { uid: card.uid, id: card.id, up: card.up };
  if (s.burn) c.burned.push(spent); else c.discard.push(spent);
  emit(r, { t: 'played', burn: !!s.burn, discard: c.discard.length });
  checkBet(r, 'now');
  finish(r);
  return true;
}

export function bribe(r) {
  const c = r.combat;
  if (has(r, 'blackcard') || c.over || c.phase !== 'player' || c.bribed || r.heat <= 0 || r.chips < CFG.bribeCost) return false;
  c.bribed = true;
  addChips(r, -CFG.bribeCost);
  coolHeat(r, CFG.bribeCool);
  emit(r, { t: 'bribe' });
  return true;
}

export function endTurn(r) {
  const c = r.combat;
  if (c.over || c.phase !== 'player') return false;
  c.phase = 'enemy'; c.betsOpen = false;
  for (const e of c.enemies) e.untouchable = false;
  emit(r, { t: 'endTurn' });
  checkBet(r, 'turn');
  if (finish(r)) return true;
  const kept = c.hand.filter(k => spec(k).keep);
  c.discard.push(...c.hand.splice(0).filter(k => !kept.includes(k)));
  c.hand = kept;
  emit(r, { t: 'discardHand', discard: c.discard.length });
  if (!c.tricks) {
    coolHeat(r, mod(r, 'clean', CFG.coolClean));
  }
  fire(r, 'turnEnd');
  c.rattled = 0;
  for (const e of living(r)) {
    enemyMove(r, e);
    if (c.over) return true;
    if (finish(r)) return true;
  }
  checkBet(r, 'round');
  if (finish(r)) return true;
  for (const e of living(r)) {
    const def = ENEMIES[e.kind];
    if (def.grow) { e.power += def.grow; emit(r, { t: 'power', id: e.id, now: e.power, n: def.grow }); }
    if (def.ante && !c.wonThisRound) { e.power += def.ante; emit(r, { t: 'power', id: e.id, now: e.power, n: def.ante, ante: true }); }
  }
  if (c.turn >= patience(r)) {
    emit(r, { t: 'impatient' });
    for (const e of living(r)) { e.power += CFG.impatient; emit(r, { t: 'power', id: e.id, now: e.power, n: CFG.impatient }); }
  }
  if (r.heat >= CFG.heatWatched) for (const e of living(r)) {
    e.shield += guardShield(r); emit(r, { t: 'eshield', id: e.id, now: e.shield, n: guardShield(r) });
  }
  if (r.peek) return true; // the computer player only wants to see how this turn ends
  startTurn(r);
  return true;
}
function enemyMove(r, e) {
  const c = r.combat;
  if (!ENEMIES[e.kind].armour) e.shield = 0;
  emit(r, { t: 'act', id: e.id, move: e.move, shield: e.shield });
  for (const f of moveOf(e).fx) {
    if (f.op === 'hit') {
      for (let i = 0; i < (f.times || 1); i++) {
        const n = enemyHit(r, e, f), blocked = Math.min(c.shield, n), lost = Math.min(r.hp, n - blocked);
        c.shield -= blocked; r.hp -= lost; c.tally.hpLost += lost; r.stats.taken += lost;
        emit(r, { t: 'hurt', id: e.id, n, blocked, lost, hp: r.hp, shield: c.shield });
        if (n > 0) addGrudge(r, 1);
        if (r.hp <= 0) return lose(r, e.id);
        if (c.spikes) hitEnemy(r, e, c.spikes, true);
        fire(r, 'hurt', e);
        if (e.hp <= 0) return;
      }
    } else if (f.op === 'shield') {
      const n = shieldOf(e, f);
      for (const o of f.all ? living(r) : [e]) { o.shield += n; emit(r, { t: 'eshield', id: o.id, now: o.shield, n }); }
    } else if (f.op === 'power') {
      e.power += f.n; emit(r, { t: 'power', id: e.id, now: e.power, n: f.n });
    } else if (f.op === 'steal') {
      const n = Math.min(r.chips, f.n);
      if (n) { e.stolen += n; addChips(r, -n); emit(r, { t: 'steal', id: e.id, n }); }
    } else if (f.op === 'heat') addHeat(r, f.n);
    else if (f.op === 'rattle') { c.rattled += f.n; emit(r, { t: 'buff', rattled: c.rattled }); }
    else if (f.op === 'junk') { for (let i = 0; i < f.n; i++) c.discard.push({ uid: r.nextUid++, id: f.id }); emit(r, { t: 'junk', id: e.id, card: f.id, discard: c.discard.length }); }
    else if (f.op === 'heal') { const was = e.hp; e.hp = Math.min(e.maxHp, e.hp + shieldOf(e, f)); emit(r, { t: 'ehealed', id: e.id, hp: e.hp, n: e.hp - was }); }
    else if (f.op === 'snatch') { const card = c.draw.pop() || c.discard.pop(); if (card) { e.held.push(card); emit(r, { t: 'snatch', id: e.id, card: { ...card }, drawLeft: c.draw.length, discard: c.discard.length }); } }
  }
  e.shaken = 0;
  chooseMove(e);
  emit(r, { t: 'intent', id: e.id });
}
function finish(r) {
  const c = r.combat;
  if (c.over) return true;
  if (mainsLeft(r)) return false;
  if (c.bet) settleBet(r, judge(r, 'over') || 'push');
  // a card won back but never played still pays out
  for (const card of [...c.hand, ...c.returning]) if (card.prize) {
    const p = endPrize(r, 'card', card.prize, card);
    emit(r, { t: 'cashOut', card: { ...card }, ...p }); giveEndPrize(r, p, card); delete card.prize;
  }
  c.over = 'won';
  fire(r, 'fightEnd');
  emit(r, { t: 'fightWon' });
  return true;
}
