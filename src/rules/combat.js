// Fight rules. No visuals in here: every change is announced through emit(),
// which the screen turns into animation and the computer player ignores.
import { CFG } from './config.js';
import { spec } from './cards.js';
import { ENEMIES, FIGHTS } from './enemies.js';
import { EFFECTS } from './effects.js';
import { makeOffers, freshTally, judge, heatBonus } from './bets.js';
import { shuffle, int } from './rng.js';

export const emit = (r, e) => { if (r.events) r.events.push(e); };
export const has = (r, charm) => r.charms.includes(charm);
export const living = r => r.combat.enemies.filter(e => e.hp > 0);
const mainsLeft = r => r.combat.enemies.some(e => e.hp > 0 && !ENEMIES[e.kind].called);

// ---------- values ----------
export function bonusValue(r, b) {
  if (!b) return 0;
  const c = r.combat;
  switch (b.kind) {
    case 'bet': return c.bet ? b.n : 0;
    case 'won': return c.lastBet === 'won' ? b.n : 0;
    case 'played': return b.n * c.before;
    case 'heat': return b.n * r.heat;
    case 'chips': return Math.floor(r.chips / b.per) * b.n;
    case 'shield': return Math.floor(c.shield / b.per) * b.n;
  }
}
/** A hit before the target's own Mark is added. */
export function hitValue(r, f) {
  return f.n + bonusValue(r, f.bonus) + r.combat.nerve + (has(r, 'matchbook') && r.heat >= CFG.heatWatched ? 3 : 0);
}
export function moveOf(e) { return ENEMIES[e.kind].moves[e.move]; }
export function enemyHit(r, e, f) {
  return Math.max(0, f.n + e.power + (f.perHeat || 0) * r.heat - e.shaken);
}
/** Total damage every enemy is about to deal, before your Shield. */
export function incoming(r) {
  let n = 0;
  for (const e of living(r)) for (const f of moveOf(e).fx) if (f.op === 'hit') n += enemyHit(r, e, f) * (f.times || 1);
  return n;
}
export const costOf = card => (card.free ? 0 : spec(card).cost);

export function whyNot(r, card) {
  const s = spec(card), c = r.combat;
  if (s.junk) return 'An IOU cannot be played';
  if (costOf(card) > c.energy) return 'Not enough energy';
  if (s.pay > r.chips) return `Needs ${s.pay} chips`;
  if (!c.bet && s.fx.some(f => EFFECTS[f.op].needsBet)) return 'Needs a live bet';
  return null;
}

// ---------- changes ----------
export function addChips(r, n) {
  r.chips = Math.max(0, r.chips + n);
  emit(r, { t: 'chips', now: r.chips, n });
}
function changeHp(r, n, why) {
  const was = r.hp;
  r.hp = Math.max(0, Math.min(r.maxHp, r.hp + n));
  if (r.hp !== was) emit(r, { t: 'hp', now: r.hp, n: r.hp - was, why });
}
export function gainShield(r, n) {
  const c = r.combat;
  c.shield += n; c.tally.shield += n;
  emit(r, { t: 'shield', now: c.shield, n });
}
export function hitEnemy(r, e, base, pierce) {
  if (e.hp <= 0) return;
  const c = r.combat, n = Math.max(0, base + (pierce ? 0 : e.mark));
  const blocked = pierce ? 0 : Math.min(e.shield, n);
  e.shield -= blocked;
  const dealt = Math.min(e.hp, n - blocked);
  e.hp -= dealt;
  c.tally.dmg += n; c.tally.big = Math.max(c.tally.big, n);
  r.stats.damage += dealt; r.stats.bestHit = Math.max(r.stats.bestHit, n);
  emit(r, { t: 'hit', id: e.id, n, blocked, hp: e.hp, shield: e.shield, blood: pierce });
  if (e.hp <= 0) {
    c.tally.kills++;
    emit(r, { t: 'ko', id: e.id });
    if (e.stolen) addChips(r, e.stolen);
  } else if (ENEMIES[e.kind].loop2 && !e.flipped && e.hp <= e.maxHp / 2) {
    e.flipped = true; e.step = 0;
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
export function addHeat(r, n) {
  if (!n) return;
  r.heat = Math.min(CFG.heatMax, r.heat + n);
  r.stats.topHeat = Math.max(r.stats.topHeat, r.heat);
  emit(r, { t: 'heat', now: r.heat, n });
  const c = r.combat;
  if (r.heat >= CFG.heatGuard && !c.guardCame) { c.guardCame = true; spawn(r, 'guard', true); }
  if (r.heat >= CFG.heatBoss && !c.bossCame) { c.bossCame = true; spawn(r, 'pitboss', true); }
}
export function coolHeat(r, n) {
  const was = r.heat;
  r.heat = Math.max(0, r.heat - n);
  if (was !== r.heat) emit(r, { t: 'heat', now: r.heat, n: r.heat - was });
}

function spawn(r, kind, late) {
  const def = ENEMIES[kind], c = r.combat;
  const e = { id: c.nextId++, kind, hp: def.hp, maxHp: def.hp, shield: 0, mark: 0, shaken: 0, power: 0, step: 0, stolen: 0, move: null };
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
  return !c.over && !c.bet && c.betsOpen && c.offers.length > 0;
}
export function placeBet(r, i, stake) {
  const c = r.combat, offer = c.offers[i];
  if (!canBet(r) || !offer) return false;
  const bet = { ...offer, mult: offer.mult + heatBonus(r.heat), stake: { kind: stake.kind } };
  if (stake.kind === 'hp') {
    if (r.hp <= CFG.stakeHp) return false;
    bet.stake.n = CFG.stakeHp;
    changeHp(r, -CFG.stakeHp, 'stake');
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
  c.bet = bet; c.betsOpen = false; c.tally = freshTally();
  r.stats.bets++;
  emit(r, { t: 'bet', bet: { ...bet } });
  return true;
}
export function settleBet(r, result) {
  const c = r.combat, b = c.bet;
  if (!b) return;
  c.bet = null; c.lastBet = result;
  r.audit?.(b, result);
  if (result === 'won') {
    r.stats.betsWon++; c.wonThisRound = true;
    r.stats.bestMult = Math.max(r.stats.bestMult, b.mult);
    const fightOver = !mainsLeft(r);
    const pay = fightOver ? 'chips' : b.stake.kind;
    const amount = pay === 'chips' ? CFG.chipPay * b.mult : pay === 'hp' ? CFG.bloodPay * b.mult : b.mult;
    emit(r, { t: 'betWon', bet: b, pay, amount });
    if (b.stake.kind === 'hp') changeHp(r, b.stake.n + (has(r, 'bloodring') ? 2 : 0), 'stake');
    if (pay === 'chips') addChips(r, amount + (b.stake.kind === 'chips' ? b.stake.n : 0));
    if (pay === 'hp') for (const e of living(r)) hitEnemy(r, e, amount, true);
    if (b.stake.kind === 'card' && !fightOver) {
      const card = { ...b.stake.card, free: true, plays: (b.stake.card.plays || 1) - 1 + b.mult };
      if (c.phase === 'player' && c.hand.length < CFG.handMax) {
        c.hand.push(card);
        emit(r, { t: 'return', card: { ...card } });
      } else c.returning.push(card);
    }
    if (c.phase === 'player' && has(r, 'twoheaded') && !c.secondUsed && mainsLeft(r)) {
      c.secondUsed = true; c.betsOpen = true; c.offers = makeOffers(r);
      emit(r, { t: 'offers', second: true });
    }
  } else if (result === 'push' || b.insured) {
    emit(r, { t: 'betPush', bet: b, insured: !!b.insured });
    if (result !== 'push') c.lastBet = 'lost';
    if (b.stake.kind === 'hp') changeHp(r, b.stake.n, 'stake');
    if (b.stake.kind === 'chips') addChips(r, b.stake.n);
    if (b.stake.kind === 'card') c.discard.push(b.stake.card);
  } else {
    emit(r, { t: 'betLost', bet: b });
    if (b.stake.kind === 'card') { c.burned.push(b.stake.card); c.discard.push({ uid: r.nextUid++, id: 'iou' }); }
    if (has(r, 'loser')) { c.nextEnergy += 2; c.nextDraw++; }
  }
}
function checkBet(r, moment) {
  if (!r.combat.bet) return;
  const v = judge(r, moment);
  if (v) settleBet(r, v);
}

// ---------- the flow of a fight ----------
export function startFight(r) {
  const f = FIGHTS[r.fight];
  const deck = r.deck.map(k => ({ ...k }));
  r.combat = {
    fight: r.fight, turn: 0, phase: 'player', over: null, energy: 0, shield: 0, nerve: 0, aura: 0, echo: 0,
    draw: shuffle(r, 'fight', deck), hand: [], discard: [], burned: [], returning: [],
    enemies: [], nextId: 1, called: null, guardCame: false, bossCame: false,
    offers: [], lastOffers: [], bet: null, betsOpen: false, secondUsed: false, lastBet: null, wonThisRound: false,
    tally: freshTally(), before: 0, tricks: 0, bribed: false, nextEnergy: 0, nextDraw: 0,
  };
  for (const kind of f.enemies) spawn(r, kind);
  if (r.tutorial && r.fight === 0) stackTutorialDeck(r.combat);
  if (r.paid) {
    const boss = r.combat.enemies[0];
    boss.hp -= r.paid; // the bar still shows the full debt
    if (boss.hp <= boss.maxHp / 2) boss.hp = Math.floor(boss.maxHp / 2) + 1;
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
  c.shield = 0; c.before = 0; c.tricks = 0; c.echo = 0; c.bribed = false; c.secondUsed = false; c.wonThisRound = false;
  c.tally = freshTally();
  c.energy = CFG.energy + c.nextEnergy; c.nextEnergy = 0;
  emit(r, { t: 'turn', n: c.turn, energy: c.energy });
  const calls = ENEMIES[FIGHTS[c.fight].enemies[0]].calls;
  if (calls) { c.called = ['blade', 'shield', 'coin', 'trick'][int(r, 'fight', 4)]; emit(r, { t: 'called', suit: c.called }); }
  if (c.aura) gainShield(r, c.aura);
  for (const card of c.returning.splice(0)) { c.hand.push(card); emit(r, { t: 'return', card: { ...card } }); }
  draw(r, CFG.draw + c.nextDraw); c.nextDraw = 0;
  c.offers = makeOffers(r); c.betsOpen = c.offers.length > 0;
  emit(r, { t: 'offers' });
}

export function playCard(r, i, targetId) {
  const c = r.combat, card = c.hand[i];
  if (c.over || c.phase !== 'player' || !card || whyNot(r, card)) return false;
  const s = spec(card);
  const target = c.enemies.find(e => e.id === targetId && e.hp > 0) || living(r)[0];
  c.betsOpen = false;
  c.energy -= costOf(card);
  c.hand.splice(i, 1);
  let plays = card.plays || 1;
  if (c.echo) { plays += c.echo; c.echo = 0; }
  emit(r, { t: 'play', uid: card.uid, card: { ...card }, energy: c.energy, target: s.targeted ? target.id : null, plays });
  if (s.pay) addChips(r, -s.pay);
  if (s.suit === 'trick') {
    c.tricks++; r.stats.tricks++;
    if (!(has(r, 'glove') && c.tricks === 1)) addHeat(r, s.heat);
  }
  if (c.called === s.suit) {
    const w = c.enemies.find(e => ENEMIES[e.kind].calls && e.hp > 0);
    if (w) { w.shield += ENEMIES[w.kind].calls; emit(r, { t: 'eshield', id: w.id, now: w.shield, n: ENEMIES[w.kind].calls, called: true }); }
  }
  c.tally.cards++; c.tally.by[s.suit] = (c.tally.by[s.suit] || 0) + 1;
  for (let p = 0; p < plays; p++) {
    if (p) emit(r, { t: 'again', n: p + 1, of: plays });
    for (const f of s.fx) {
      if (!mainsLeft(r) && f.op === 'hit') break;
      EFFECTS[f.op].run(r, f, target);
    }
  }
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
  if (c.over || c.phase !== 'player' || c.bribed || r.heat <= 0 || r.chips < CFG.bribeCost) return false;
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
  emit(r, { t: 'endTurn' });
  checkBet(r, 'turn');
  if (finish(r)) return true;
  c.discard.push(...c.hand.splice(0));
  emit(r, { t: 'discardHand', discard: c.discard.length });
  if (!c.tricks) {
    coolHeat(r, CFG.coolClean);
    if (has(r, 'halo')) c.nextDraw += 2;
  }
  for (const e of living(r)) {
    enemyMove(r, e);
    if (r.hp <= 0) { c.over = 'lost'; r.stats.killer = ENEMIES[e.kind].name; emit(r, { t: 'dead' }); return true; }
  }
  checkBet(r, 'round');
  if (finish(r)) return true;
  for (const e of living(r)) {
    const def = ENEMIES[e.kind];
    if (def.ante && !c.wonThisRound) { e.power += def.ante; emit(r, { t: 'power', id: e.id, now: e.power, n: def.ante, ante: true }); }
  }
  if (c.turn >= CFG.patience) {
    emit(r, { t: 'impatient' });
    for (const e of living(r)) { e.power += CFG.impatient; emit(r, { t: 'power', id: e.id, now: e.power, n: CFG.impatient }); }
  }
  if (r.heat >= CFG.heatWatched) for (const e of living(r)) {
    e.shield += CFG.guardShield; emit(r, { t: 'eshield', id: e.id, now: e.shield, n: CFG.guardShield });
  }
  if (r.peek) return true; // the computer player only wants to see how this turn ends
  startTurn(r);
  return true;
}
function enemyMove(r, e) {
  const c = r.combat;
  e.shield = 0;
  emit(r, { t: 'act', id: e.id, move: e.move });
  for (const f of moveOf(e).fx) {
    if (f.op === 'hit') {
      for (let i = 0; i < (f.times || 1); i++) {
        const n = enemyHit(r, e, f), blocked = Math.min(c.shield, n), lost = Math.min(r.hp, n - blocked);
        c.shield -= blocked; r.hp -= lost; c.tally.hpLost += lost; r.stats.taken += lost;
        emit(r, { t: 'hurt', id: e.id, n, blocked, lost, hp: r.hp, shield: c.shield });
        if (r.hp <= 0) return;
      }
    } else if (f.op === 'shield') {
      for (const o of f.all ? living(r) : [e]) { o.shield += f.n; emit(r, { t: 'eshield', id: o.id, now: o.shield, n: f.n }); }
    } else if (f.op === 'power') {
      e.power += f.n; emit(r, { t: 'power', id: e.id, now: e.power, n: f.n });
    } else if (f.op === 'steal') {
      const n = Math.min(r.chips, f.n);
      if (n) { e.stolen += n; addChips(r, -n); emit(r, { t: 'steal', id: e.id, n }); }
    } else if (f.op === 'heat') addHeat(r, f.n);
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
  c.over = 'won';
  emit(r, { t: 'fightWon' });
  return true;
}
