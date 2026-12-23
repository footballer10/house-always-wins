import { newRun, act, cloneRun } from '../rules/run.js';
import { CFG } from '../rules/config.js';
import { spec, CARDS } from '../rules/cards/index.js';
import { CHARMS } from '../rules/charms.js';
import { ENEMIES, ZONES } from '../rules/enemies.js';
import { living, whyNot, canBet, incoming, stakeHp, bloodPay, chipPay, endPrize, cardPay, hotHit, guardShield, betMult, patience } from '../rules/combat.js';
import { HEROES } from '../rules/heroes.js';
import { LAST_ROW } from '../rules/map.js';
import { freshMeta, lockedIds } from '../rules/unlocks.js';
import { makeMenus } from './menus.js';
import { BETS, betTitle, betProgress, heatBonus, freshTally } from '../rules/bets.js';
import { icon, enemyArt, heroArt, charmArt } from './art.js';
import { preview } from '../rules/preview.js';
import { cardHtml, intentHtml, SUIT_NAME } from './text.js';
import { TIPS } from './tips.js';
import { load, save, drop } from './store.js';
import { play as sfx, wake, toggleMute, sound } from './audio.js';
import { setupFx, spot, burst, floatText, shake, pop, jolt, fly, wait } from './fx.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const stage = $('#stage'), scene = $('#scene'), over = $('#over');
setupFx(stage, $('#fx'));
const params = new URLSearchParams(location.search);

// ---------- fit the 1280 x 720 table to any window ----------
function fit() {
  const k = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `translate(${(innerWidth - 1280 * k) / 2}px,${(innerHeight - 720 * k) / 2}px) scale(${k})`;
}
addEventListener('resize', fit); fit();
// Nothing here may ever scroll, even if the browser tries to bring a focused button into view.
document.addEventListener('scroll', e => { const t = e.target === document ? document.scrollingElement : e.target; t.scrollTop = t.scrollLeft = 0; }, true);

// ---------- state of the screen ----------
let R = null;                 // the run (rules own it)
let V = null;                 // the numbers currently shown; they trail R while things animate
let H = [];                   // cards on screen: { uid, card, el }
let busy = false, pending = null;
let sel = null, aim = 0;      // chosen card, chosen enemy
let slip = null, stakeCard = false; // bet being placed
let ghost = null;             // the card being played right now
let screenKeys = null;        // key handler for menus
const seenTips = new Set(JSON.parse(load('tips') || '[]'));

window.__haw = { get run() { return R; }, get busy() { return busy; } }; // for automated play tests

const toast = $('#toast');
let toastT;
function say(text) { toast.textContent = text; toast.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => (toast.className = ''), 1500); }

function snapshot() {
  const c = R.combat;
  return {
    hp: R.hp, chips: R.chips, heat: R.heat, energy: c.energy, shield: c.shield, nerve: c.nerve, aura: c.aura, echo: c.echo, bet: c.bet,
    grudge: c.grudge, spikes: c.spikes, rattled: c.rattled, income: c.income, freeNext: c.freeNext, holdShield: c.holdShield, omens: c.omens.length,
    tally: { ...c.tally, by: { ...c.tally.by }, seq: [...c.tally.seq] }, drawN: c.draw.length, discN: c.discard.length,
    foes: Object.fromEntries(c.enemies.map(e => [e.id, { ...e }])),
  };
}
const persist = () => { try { save('run', JSON.stringify({ ...R, events: [], audit: undefined })); } catch { /* fine */ } };

// ---------- shared pieces ----------
function topBar() {
  const row = R.at?.row ?? -1, few = R.charms.length <= 3;
  return `<header id="top">
    <div class="place"><b>${ZONES[R.zone].name}</b><span class="pips">${Array.from({ length: LAST_ROW + 1 }, (_, i) => `<i class="${i < row ? 'done' : i === row ? 'now' : ''} ${i === LAST_ROW ? 'boss' : ''}"></i>`).join('')}</span></div>
    <div class="charms">${R.charms.map(c => `<span class="charm" id="ch-${c}" title="${CHARMS[c].text}">${charmArt(c)}${few ? `<em>${CHARMS[c].short}</em>` : ''}</span>`).join('')}</div>
    <div class="tools"><button id="b-deck" type="button">${icon('card')}Deck${R.charms.length ? ' and charms' : ''} <kbd>V</kbd></button><button id="b-help" type="button">Help <kbd>H</kbd></button>${muteButton()}</div>
  </header>`;
}
const muteButton = () => `<button id="b-mute" type="button" aria-label="Sound">${icon(sound.muted ? 'mute' : 'sound')}<kbd>M</kbd></button>`;
const backdrop = `<div class="velvet"></div><div class="lamp"></div><div class="felt"></div><div class="drape l"></div><div class="drape r"></div>`;

// ---------- fight screen ----------
function buildFight() {
  sel = null; slip = null; stakeCard = false; ghost = null; H = []; screenKeys = null; aim = 0;
  V = snapshot();
  scene.className = `fight z${R.zone}` + (R.enc.kind === 'boss' ? ' bossroom' : '');
  scene.innerHTML = `${backdrop}${topBar()}
    <section id="bets"></section>
    <section id="foes"></section>
    <section id="heat"><h3>${icon('flame')}Heat <b class="n"></b></h3>
      <div class="gauge"><div class="tube">${Array.from({ length: 10 }, (_, i) => `<i data-n="${10 - i}"></i>`).join('')}</div>
      <div class="marks">
        <p data-at="10"><b>10 The Pit Boss</b>walks in. Any more Heat burns you</p>
        <p data-at="6"><b>6 A guard joins</b>All hits on you +${CFG.hotHit[R.zone]}. Bets pay +2</p>
        <p data-at="3"><b>3 On guard</b>Enemies +${guardShield(R)} Shield a turn. Bets pay +1</p>
      </div></div>
      <button id="bribe" type="button"><b>Bribe</b> <span>${CFG.bribeCost} chips, -${CFG.bribeCool} Heat</span><kbd>T</kbd></button>
    </section>
    <section id="me"><div class="who">${heroArt(R.hero)}</div>
      <div class="bar hpbar"><i></i><span></span></div>
      <div class="row"><span class="stat sh">${icon('shield')}<b></b></span><span class="stat ch">${icon('coin')}<b></b></span></div>
      <div class="inc"></div><div class="buffs"></div>
    </section>
    <section id="hand"></section>
    <section id="side"><div class="orb"><b></b><span>energy</span></div>
      <button id="end" type="button">End turn <kbd>E</kbd></button>
      <div class="piles"><span id="p-draw">${icon('card')}<b></b> to draw</span><span id="p-disc">${icon('card')}<b></b> discard</span></div>
    </section>
    <div id="hint"></div>`;
  $('#foes').innerHTML = '';
  for (const e of R.combat.enemies) if (e.hp > 0) addFoe(e);
}
function addFoe(e) {
  const def = ENEMIES[e.kind], el = document.createElement('button');
  el.type = 'button'; el.className = `foe ${e.kind} ${def.boss ? 'boss' : ''}`; el.dataset.id = e.id;
  el.innerHTML = `<div class="intent"></div><div class="body">${enemyArt(e.kind, e)}</div>
    <div class="info"><div class="fname">${def.name}</div>
    <div class="bar"><u></u><i></i><span></span><em class="fsh">${icon('shield')}<b></b></em></div>
    <div class="tags"></div>${def.trait ? `<div class="trait"></div>` : ''}</div><div class="pre"></div>`;
  $('#foes').append(el);
  sizeFoes(); paintFoe(e.id);
  return el;
}
const foeEl = id => $(`.foe[data-id="${id}"]`);
function sizeFoes() { $('#foes').dataset.n = $$('.foe:not(.gone)').length; }

function paintFoe(id) {
  const e = V.foes[id], el = foeEl(id);
  if (!e || !el) return;
  const def = ENEMIES[e.kind], real = R.combat.enemies.find(x => x.id === id);
  $('.bar i', el).style.width = $('.bar u', el).style.width = 100 * e.hp / e.maxHp + '%';
  $('.bar span', el).textContent = `${e.hp} / ${e.maxHp}${def.boss ? ' debt' : ''}`;
  $('.fsh', el).classList.toggle('on', e.shield > 0); $('.fsh b', el).textContent = e.shield;
  $('.tags', el).innerHTML = [
    e.mark && `<span class="t-mark">Marked: your hits +${e.mark}</span>`, e.shaken && `<span class="t-shake">Shaken: its hits -${e.shaken}</span>`,
    e.power > 0 && `<span class="t-power">Hits +${e.power}</span>`, e.power < 0 && `<span class="t-shake">Hits ${e.power}</span>`, real?.untouchable && '<span class="t-power">Untouchable this turn</span>', e.stolen && `<span class="t-steal">Holding ${e.stolen} chips</span>`, e.held?.length && `<span class="t-steal">Holding ${e.held.length === 1 ? 'a card' : e.held.length + ' cards'}</span>`].filter(Boolean).join('');
  const shown = { ...R, heat: V.heat };
  if (real) $('.intent', el).innerHTML = intentHtml(shown, { ...e, move: e.move ?? real.move });
  const beat = e.flipped ? def.beat2 : def.beat, nth = { 3: 'third', 4: 'fourth' };
  if (def.trait) $('.trait', el).innerHTML = def.calls && R.combat.called
    ? `<b class="calls ${R.combat.called}">${icon(R.combat.called)}Calls ${SUIT_NAME[R.combat.called]}s</b> Each one you play gives it ${def.calls} Shield.${def.ante ? `<br><b>Ante up.</b> No bet won this turn: it hits ${def.ante} harder.` : ''}`
    : beat ? `<b>Keep the beat.</b> Every ${nth[beat[0]]} card you play in a turn costs you ${beat[1]} Health.`
    : `<b>${def.trait.name}.</b> ${def.trait.text}`;
}
function paintMe() {
  $('.hpbar i').style.width = 100 * V.hp / R.maxHp + '%';
  $('.hpbar').classList.toggle('low', V.hp <= 18);
  $('.hpbar span').textContent = `${V.hp} / ${R.maxHp}`;
  $('.sh b').textContent = V.shield; $('.sh').classList.toggle('none', !V.shield);
  $('.ch b').textContent = V.chips;
  $('.orb b').textContent = V.energy; $('.orb').classList.toggle('none', V.energy <= 0);
  $('#p-draw b').textContent = V.drawN; $('#p-disc b').textContent = V.discN;
  $('.buffs').innerHTML = [R.hero === 'bouncer' && `<b>${V.grudge}</b> Grudge`, V.omens && `${V.omens} ${V.omens > 1 ? 'omens' : 'omen'} next turn`, V.nerve && `Hits +${V.nerve}`, V.rattled && `Rattled: hits -${V.rattled}`, V.spikes && `Hit back ${V.spikes}`, V.income && `+${V.income} chips a turn`, V.freeNext && 'Next card is free', V.holdShield && 'Keep Shield', V.aura && `+${V.aura} Shield a turn`, V.echo && 'Next card plays twice'].filter(Boolean).map(t => `<span>${t}</span>`).join('');
  const c = R.combat, inc = V.inc = busy ? V.inc ?? 0 : incoming(R);
  $('.inc').innerHTML = c.over ? '' : inc ? (inc > V.shield ? `<b>${inc - V.shield}</b> damage coming` : '<b class="ok">Fully blocked</b>') : '<b class="ok">No attack coming</b>';
}
function paintHeat() {
  $('#heat .n').textContent = V.heat;
  $$('#heat .tube i').forEach(i => i.classList.toggle('on', +i.dataset.n <= V.heat));
  $$('#heat .marks p').forEach(p => p.classList.toggle('on', V.heat >= +p.dataset.at));
  $('#heat').dataset.level = V.heat >= 10 ? 3 : V.heat >= 6 ? 2 : V.heat >= 3 ? 1 : 0;
  const b = $('#bribe');
  b.disabled = busy ? b.disabled : R.combat.bribed || R.heat === 0 || R.chips < CFG.bribeCost || !!R.combat.over;
  const quiet = R.lesson && !R.stats.tricks;
  $('#heat').classList.toggle('hide', quiet);
}
const multOf = o => betMult(R, o);
const endLine = (kind, m, card) => { const p = endPrize(R, kind, m, card); return { heal: `Heal ${p.amount}`, chips: `Win ${p.amount} chips`, improve: 'Improve the card for good' }[p.pay]; };
const ifEnds = (kind, m, card) => (kind === 'chips' ? '' : `<small class="ends">If it ends the fight: ${endLine(kind, m, card)}</small>`);
const payoff = { hp: m => `Hit every enemy for ${bloodPay(R) * m}`, chips: m => `Win ${chipPay(R) * m} chips`, card: (m, k) => { const p = cardPay(R, k, m); return `It returns free${p.plays > 1 ? ` and plays ${p.plays} times` : ''}${p.chips ? `, +${p.chips} chips` : ''}`; } };
function paintBets(enter) {
  const box = $('#bets'), c = R.combat;
  const teaching = R.lesson && c.turn < 2;
  box.classList.toggle('hide', teaching);
  if (V.bet) {
    const b = V.bet, st = b.stake;
    const pot = st.kind === 'hp' ? `${icon('heart')}<b>${st.n} Health</b>` : st.kind === 'chips' ? `${icon('coin')}<b>${st.n} chips</b>` : `${icon('card')}<b>${spec(st.card).title}</b>`;
    box.innerHTML = `<h3>Bet is live</h3><div class="live"><div class="lt">${betTitle(b)}</div><div class="prog"><i></i><span></span></div>
      <div class="pot k-${st.kind}"><small>In the pot</small>${pot}</div>
      <div class="pays"><span class="mult big">x${b.mult}</span><em>${payoff[st.kind](b.mult, st.card)}</em></div>${ifEnds(st.kind, b.mult, st.card)}${b.insured ? '<div class="ins">Insured: a loss returns the stake</div>' : ''}</div>`;
    paintProgress();
  } else if (slip !== null && c.offers[slip]) {
    const o = c.offers[slip], m = multOf(o);
    if (stakeCard) box.innerHTML = `<h3>Stake a card</h3><div class="live"><div class="lt">${betTitle(o)}</div><p class="ask">Pick a card from your hand to put in the pot. You cannot play it unless you win. Once-a-fight cards never repeat.</p><div class="pays"><span class="mult big">x${m}</span><em>${payoff.card(m)}</em></div>${ifEnds('card', m)}</div><button class="back" data-back type="button">Back <kbd>Esc</kbd></button>`;
    else box.innerHTML = `<h3>What will you risk?</h3><div class="lt">${betTitle(o)} <span class="mult">x${m}</span></div><div class="stakes">
      ${[['hp', 'Q', 'heart', `${stakeHp(R)} Health`, R.hp > stakeHp(R)], ['chips', 'W', 'coin', `${CFG.stakeChips} chips`, R.chips >= CFG.stakeChips], ['card', 'R', 'card', 'A card', c.hand.some(k => !spec(k).junk)]]
        .map(([k, key, ic, name, ok]) => `<button type="button" class="stake k-${k}" data-stake="${k}" ${ok ? '' : 'disabled'}><span class="sk">${icon(ic)}<b>${name}</b><kbd>${key}</kbd></span><em>${ok ? payoff[k](m) : 'Not enough'}</em>${ok ? ifEnds(k, m) : ''}</button>`).join('')}
      </div><button class="back" data-back type="button">Back <kbd>Esc</kbd></button>`;
  } else {
    const open = canBet(R) && !busy;
    const list = c.offers || [];
    if (!list.length) { box.innerHTML = '<h3>Place a bet</h3>'; return; }
    if (c.betsOpen) box.innerHTML = `<h3>Place a bet</h3><div class="slips">${list.map((o, i) => `<button type="button" class="slip ${o.mult > 2 ? 'bold' : ''}" data-slip="${i}" ${open || busy ? '' : 'disabled'} style="--i:${i}"><kbd>${'QWR'[i]}</kbd><span class="st">${betTitle(o)}</span><span class="mult ${multOf(o) > 3 ? 'big' : ''}">x${multOf(o)}</span></button>`).join('')}</div>${R.hero === 'seer' && !c.before ? '<div class="hotpay">You may play one card first</div>' : ''}${heatBonus(R.heat) ? `<div class="hotpay">${icon('flame')}Heat adds +${heatBonus(R.heat)} to every payout</div>` : ''}`;
    else box.innerHTML = `<h3>No more bets</h3><p class="closed">${c.lastResult || `Bets close when you play your ${R.hero === 'seer' ? 'second' : 'first'} card. New ones next turn.`}</p>`;
    if (enter && c.betsOpen) { $$('.slip', box).forEach((s, i) => s.animate([{ transform: 'translateX(-320px) rotate(-6deg)' }, { transform: 'translateX(12px)', offset: 0.7 }, { transform: 'none' }], { duration: 320, delay: i * 60, fill: 'backwards', easing: 'ease-out' })); }
  }
}
function paintProgress() {
  if (!V.bet || !$('#bets .prog')) return;
  const p = betProgress({ ...R, heat: V.heat, combat: { ...R.combat, tally: V.tally, shield: V.shield, enemies: R.combat.enemies } }, V.bet);
  if (!p) return;
  const b = V.bet, max = b.p.max, bar = $('#bets .prog');
  $('i', bar).style.width = Math.min(100, 100 * p.cur / (p.goal || 1)) + '%';
  bar.classList.toggle('full', p.cur >= p.goal);
  $('span', bar).textContent = max ? `${p.cur} (need ${p.goal} to ${max})` : `${p.cur} / ${p.goal}${BETS[b.type].unit ? ' ' + BETS[b.type].unit : ''}`;
}

// ---------- the hand ----------
const PILE = { draw: { x: 1130, y: 700 }, disc: { x: 1220, y: 700 } };
function makeCard(card, from) {
  const wrap = document.createElement('div');
  wrap.className = 'holder'; wrap.innerHTML = cardHtml(card, R);
  if (from) wrap.style.transform = `translate(${from.x - 262 - 76}px,${from.y - 490 - 100}px) scale(.3) rotate(25deg)`;
  $('#hand').append(wrap);
  const h = { uid: card.uid, card, el: wrap };
  H.push(h);
  return h;
}
/** Slim cards have narrow lines: shrink the words only as far as each card needs. */
function fitWords(el, slim) {
  const box = $('.words', el), text = box.firstElementChild, name = $('.name', el);
  box.style.fontSize = name.style.fontSize = '';
  if (!slim) return;
  for (let s = 14.5; s > 10 && (text.offsetHeight > box.clientHeight || box.scrollWidth > box.clientWidth); s -= 0.5) box.style.fontSize = s + 'px';
  for (let s = 15; s > 10 && (name.scrollHeight > name.clientHeight || name.scrollWidth > name.clientWidth); s -= 0.5) name.style.fontSize = s + 'px';
}
function layoutHand() {
  // Up to five full-size cards; more than that get slimmer, so none ever covers another.
  const n = H.length, room = 800, slim = n > 5, step = slim ? room / n : 160, w = slim ? step - 9 : 152, x0 = (room - (step * (n - 1) + w)) / 2;
  const box = $('#hand'); box.classList.toggle('slim', slim); box.style.setProperty('--w', w + 'px');
  for (const h of H) fitWords(h.el, slim);
  H.forEach((h, i) => {
    const up = sel === h.uid, mid = i - (n - 1) / 2;
    h.el.style.transform = `translate(${x0 + i * step}px,${up ? -12 : slim ? 0 : Math.abs(mid) * 3}px) rotate(${up || slim ? 0 : mid * 1.1}deg) scale(${up ? 1.06 : 1})`;
    h.el.style.zIndex = up ? 50 : i;
    h.el.classList.toggle('sel', up);
  });
}
function paintHand() {
  // match on-screen cards to the rules' hand, then rewrite their live numbers
  const hand = R.combat.hand;
  for (const h of [...H]) if (!hand.some(k => k.uid === h.uid)) { h.el.remove(); H.splice(H.indexOf(h), 1); }
  for (const k of hand) if (!H.some(h => h.uid === k.uid)) makeCard(k);
  H.sort((a, b) => hand.findIndex(k => k.uid === a.uid) - hand.findIndex(k => k.uid === b.uid));
  H.forEach((h, i) => {
    h.card = hand[i];
    const no = whyNot(R, h.card), junk = spec(h.card).junk;
    h.el.innerHTML = cardHtml(h.card, R, { key: i + 1, cls: stakeCard ? (junk ? 'dim' : 'stakeable') : no ? 'dim' : 'ready' });
  });
  layoutHand();
}
function paintAim() {
  const card = sel && R.combat.hand.find(k => k.uid === sel), foes = living(R);
  $('#foes').classList.toggle('aiming', !!card);
  aim = Math.max(0, Math.min(aim, foes.length - 1));
  const pv = card && preview(R, sel), all = card && spec(card).fx.some(f => f.all);
  for (const el of $$('.foe')) {
    const id = +el.dataset.id, does = pv?.foes[id], on = !!card && id === foes[aim]?.id;
    el.classList.toggle('aim', on);
    $('.pre', el).classList.toggle('maybe', !on && !all);
    $('.pre', el).innerHTML = does ? `<b>-${does.n}</b>${does.ko ? '<em>KNOCKOUT</em>' : does.lands < does.n ? `<em class="in">${does.lands} gets in</em>` : ''}` : '';
  }
  $('#hint').textContent = card ? (foes.length > 1 ? `Click an enemy, or Tab to switch and ${H.findIndex(h => h.uid === sel) + 1} to play` : `Click the enemy, or press ${H.findIndex(h => h.uid === sel) + 1} again`) : stakeCard ? 'Pick a card to stake: click it or press its number' : '';
}

function refresh() {
  V = snapshot();
  paintMe(); paintHeat(); paintBets(); paintHand(); paintAim();
  for (const id in V.foes) paintFoe(+id);
  const c = R.combat, stuck = !c.hand.some(k => !whyNot(R, k)) && !canBet(R);
  $('#end').classList.toggle('go', stuck && !c.over);
  tick();
}

// ---------- showing what happened ----------
const banner = async (html, cls, ms) => {
  const el = document.createElement('div');
  el.className = 'banner ' + cls; el.innerHTML = html; stage.append(el);
  await wait(ms); el.classList.add('out'); setTimeout(() => el.remove(), 260);
};
const GOLDS = ['#f4b93e', '#ffe08a', '#dc3350', '#fff3d9'];
function vignette(cls) { const v = document.createElement('div'); v.className = 'vig ' + cls; stage.append(v); setTimeout(() => v.remove(), 420); }
async function rakeGhost(burn) {
  if (!ghost) return;
  const g = ghost; ghost = null;
  if (burn) { const p = spot(g.el); burst(p.x, p.y, { n: 24, colors: ['#ff8a2b', '#ffe07a', '#dc3350'], gravity: -300, speed: 200 }); }
  g.el.style.transition = 'transform .22s ease-in, opacity .22s'; g.el.style.opacity = burn ? 0 : 0.2;
  g.el.style.transform = burn ? g.el.style.transform + ' scale(1.2)' : `translate(${PILE.disc.x - 338}px,${PILE.disc.y - 590}px) scale(.2) rotate(40deg)`;
  setTimeout(() => g.el.remove(), 230);
}

const cardFly = () => icon('card', 'gold');
const SHOW = {
  async turn(e) { V.energy = e.energy; V.shield = e.shield; V.spikes = 0; V.freeNext = 0; V.holdShield = false; V.tally = freshTally(); V.bet = null; paintMe(); pop($('.orb')); },
  async called() { for (const id in V.foes) paintFoe(+id); const f = $('.foe.wheel') || $('.foe.house'); f?.classList.add('spinning'); setTimeout(() => f?.classList.remove('spinning'), 900); },
  async draw(e) { V.drawN = e.drawLeft; V.discN = e.discard; paintMe(); makeCard(e.card, PILE.draw); void $('#hand').offsetWidth; layoutHand(); sfx('draw'); await wait(60); },
  async reshuffle() { sfx('draw'); },
  async return(e) {
    const h = makeCard(e.card, { x: 150, y: 260 }); void h.el.offsetWidth; layoutHand(); sfx('shield');
    await wait(260); const p = spot(h.el); burst(p.x, p.y, { n: 26, colors: GOLDS, speed: 330 });
  },
  async offers(e) { busy = false; paintBets(true); busy = true; if (e.second) { sfx('bet'); await banner('<h2>Bet again?</h2><p>The table is open once more.</p>', 'small', 700); } },
  async bet(e) {
    V.bet = e.bet; V.tally = freshTally(); slip = null; stakeCard = false; sfx('bet');
    if (e.bet.stake.kind === 'card') { const h = H.find(x => x.uid === e.bet.stake.card.uid); if (h) { H.splice(H.indexOf(h), 1); h.el.style.transform = 'translate(-190px,-240px) scale(.4) rotate(-14deg)'; h.el.style.opacity = 0; setTimeout(() => h.el.remove(), 260); layoutHand(); } }
    paintBets(); const el = $('#bets .live'); el?.animate([{ transform: 'scale(1.18) rotate(-2deg)' }, { transform: 'scale(.97)', offset: 0.6 }, { transform: 'none' }], { duration: 260 });
    const p = spot($('#bets .pot')); burst(p.x, p.y, { n: 10, shape: 'chip', colors: ['#f4b93e', '#dc3350'], speed: 220, up: 120 });
    await wait(260);
  },
  async play(e) {
    V.energy = e.energy; V.tally.cards++; const suit = spec(e.card).suit; V.tally.by[suit] = (V.tally.by[suit] || 0) + 1; V.tally.seq.push(suit);
    paintMe(); paintProgress(); sfx('play');
    const h = H.find(x => x.uid === e.uid);
    if (h) {
      H.splice(H.indexOf(h), 1); ghost = h; h.el.style.zIndex = 90; h.el.classList.add('ghost');
      const t = e.target ? spot($('.body', foeEl(e.target))) : { x: 640, y: 330 };
      h.el.style.transform = `translate(${t.x - 338 + (e.target ? -150 : 0)}px,${t.y - 590}px) scale(.82) rotate(${e.target ? 9 : 0}deg)`;
      layoutHand();
    }
    await wait(150);
    if (e.plays > 1) $('.card', ghost?.el || document)?.insertAdjacentHTML('beforeend', `<span class="again">1/${e.plays}</span>`);
  },
  async again(e) { const a = ghost && $('.again', ghost.el); if (a) { a.textContent = `${e.n}/${e.of}`; pop(ghost.el.firstElementChild, 1.18, 200); } sfx('play'); await wait(130); },
  async played(e) { V.discN = e.discard; await rakeGhost(e.burn); paintMe(); await wait(60); },
  async hit(e) {
    const f = V.foes[e.id], el = foeEl(e.id); f.hp = e.hp; f.shield = e.shield; V.tally.dmg += e.n; V.tally.big = Math.max(V.tally.big, e.n);
    const p = spot($('.body', el)), k = Math.min(2.4, e.n / 12);
    if (ghost && !e.blood) ghost.el.firstElementChild.animate([{ transform: 'none' }, { transform: 'translate(46px,-6px) rotate(14deg)', offset: 0.3 }, { transform: 'none' }], { duration: 170 });
    paintFoe(e.id); paintProgress();
    if (e.blocked >= e.n) { sfx('block'); floatText(p.x, p.y - 20, 'Blocked', 'blue'); burst(p.x, p.y, { n: 8, colors: ['#8fd0ff', '#fff'] }); }
    else {
      sfx('hit', k); jolt($('.body', el), 10 + k * 10); shake(3 + k * 6, 160 + k * 60);
      floatText(p.x, p.y - 20, `-${e.n}`, (e.n >= 18 ? 'big ' : '') + (e.blood ? 'blood' : 'gold')); burst(p.x, p.y, { n: 8 + k * 12, colors: e.blood ? ['#dc3350', '#ff7a8f'] : ['#fff', '#f4b93e', '#ff8a2b'], speed: 260 + k * 200 });
    }
    await wait(125);
  },
  async ko(e) {
    const el = foeEl(e.id), p = spot($('.body', el)); V.tally.kills++; paintProgress();
    sfx('ko'); shake(14, 380); burst(p.x, p.y, { n: 46, colors: GOLDS, shape: 'chip', speed: 560, up: 200, life: 1.1, size: 10 });
    el.classList.add('gone'); await wait(330); sizeFoes();
  },
  async flip(e) {
    V.foes[e.id].flipped = true; const el = foeEl(e.id); sfx('flip');
    const b = $('.body', el); await b.animate([{ transform: 'none' }, { transform: 'scaleX(0) translateY(-20px)' }], { duration: 260, easing: 'ease-in' }).finished;
    b.innerHTML = enemyArt(V.foes[e.id].kind, V.foes[e.id]); shake(16, 500); vignette('red');
    b.animate([{ transform: 'scaleX(0) translateY(-20px)' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 420 });
    const t = ENEMIES[V.foes[e.id].kind].flipText; await banner(`<h2>${t[0]}</h2><p>${t[1]} Nothing more can hurt ${t[2]} this turn.</p>`, 'redb', 1500); paintFoe(e.id);
  },
  async shield(e) { V.shield = e.now; V.tally.shield += e.n; paintMe(); paintProgress(); sfx('shield'); pop($('.sh'), 1.4); const p = spot($('.sh')); floatText(p.x, p.y - 20, `+${e.n}`, 'blue'); await wait(110); },
  async energy(e) { V.energy = e.now; paintMe(); pop($('.orb'), 1.4); sfx('pick'); await wait(110); },
  async chips(e) { V.chips = e.now; paintMe(); pop($('.ch'), 1.35); sfx('chips'); const p = spot($('.ch')); floatText(p.x, p.y - 20, (e.n > 0 ? '+' : '') + e.n, e.n > 0 ? 'gold' : 'grey'); if (e.n > 0) burst(p.x, p.y, { n: Math.min(30, e.n), shape: 'chip', speed: 260, up: 160 }); await wait(110); },
  async hp(e) { V.hp = e.now; paintMe(); const p = spot($('.hpbar')); floatText(p.x, p.y, (e.n > 0 ? '+' : '') + e.n, e.n > 0 ? 'green' : 'blood'); await wait(90); },
  async mark(e) { V.foes[e.id].mark = e.now; paintFoe(e.id); pop($('.tags', foeEl(e.id))); await wait(60); },
  async shake(e) { V.foes[e.id].shaken = e.now; paintFoe(e.id); pop($('.intent', foeEl(e.id))); await wait(60); },
  async grudge(e) { V.grudge = e.now; paintMe(); pop($('.buffs'), 1.15); await wait(50); },
  async buff(e) { for (const k in e) if (k !== 't') V[k] = e[k]; paintMe(); pop($('.buffs'), 1.2); sfx(e.rattled ? 'hurt' : 'pick'); if (e.rattled) say('Rattled: your hits are weaker next turn'); await wait(80); },
  async omen(e) { V.omens = e.n; paintMe(); pop($('.buffs'), 1.2); sfx('cool'); await wait(80); },
  async omenLands(e) { V.omens = e.n; paintMe(); sfx('flip'); const p = spot($('.who')); burst(p.x, p.y, { n: 16, colors: ['#ffe07a', '#b57bff', '#fff'] }); floatText(p.x + 60, p.y - 30, 'Omen', 'gold'); await wait(180); },
  async polish() { sfx('win'); burst(660, 600, { n: 40, colors: GOLDS }); for (const h of H) { const k = R.combat.hand.find(x => x.uid === h.uid); if (k) h.el.innerHTML = cardHtml({ ...k, up: true }, R); } await wait(200); },
  async gain(e) { makeCard(e.card, { x: 640, y: 330 }); void $('#hand').offsetWidth; layoutHand(); sfx('draw'); await wait(80); },
  async junk(e) { V.discN = e.discard; paintMe(); fly(cardFly(e.card), spot($('.body', foeEl(e.id))), PILE.disc, { ms: 380 }); say(`${CARDS[e.card].name} goes into your deck for this fight`); await wait(300); },
  async snatch(e) { V.drawN = e.drawLeft; V.discN = e.discard; V.foes[e.id].held = [...(V.foes[e.id].held || []), e.card]; paintMe(); fly(cardFly(e.card.id), PILE.draw, spot($('.body', foeEl(e.id))), { ms: 420 }); say(`It grabs ${spec(e.card).title}`); await wait(380); paintFoe(e.id); },
  async freed(e) { V.discN = e.discard; paintMe(); say('Your cards spill back out'); },
  async ehealed(e) { V.foes[e.id].hp = e.hp; paintFoe(e.id); const p = spot($('.body', foeEl(e.id))); floatText(p.x, p.y, `+${e.n}`, 'green'); sfx('shield'); await wait(160); },
  async nerve(e) { V.nerve = e.now; paintMe(); pop($('.buffs')); sfx('pick'); await wait(80); },
  async aura(e) { V.aura = e.now; paintMe(); },
  async echo(e) { V.echo = e.now; paintMe(); sfx('pick'); pop($('.buffs')); await wait(80); },
  async raise(e) { V.bet = { ...V.bet, mult: e.mult }; paintBets(); sfx('bet'); pop($('#bets .mult'), 1.7, 380); await wait(220); },
  async insure() { V.bet = { ...V.bet, insured: true }; paintBets(); sfx('pick'); },
  async heat(e) {
    const was = V.heat; V.heat = e.now; paintHeat(); for (const id in V.foes) paintFoe(+id);
    if (e.n > 0) { sfx('heat'); pop($('#heat .tube'), 1.12); const p = spot($('#heat .tube')); burst(p.x, p.y + 110 - e.now * 22, { n: 6 * e.n, colors: ['#ff8a2b', '#ffe07a'], gravity: -400, speed: 160 }); floatText(p.x, p.y, `+${e.n} Heat`, 'hot'); } else sfx('cool');
    if (was < 3 && e.now >= 3) say('They are on guard. Bets now pay +1.');
    await wait(90);
  },
  async impatient() { say(`The house is losing patience: hits +${CFG.impatient} every turn.`); await wait(150); },
  async bribe() { say('The floor manager looks the other way.'); },
  async arrive(e) {
    V.foes[e.enemy.id] = { ...e.enemy }; const pit = e.enemy.kind === 'pitboss';
    sfx(pit ? 'boss' : 'alarm'); vignette('red');
    const el = addFoe(e.enemy); el.animate([{ transform: 'translateX(420px)' }, { transform: 'translateX(-16px)', offset: 0.75 }, { transform: 'none' }], { duration: pit ? 520 : 380, easing: 'ease-out' });
    if (pit) shake(18, 600);
    await banner(pit ? '<h2>The Pit Boss</h2><p>He has seen enough.</p>' : `<h2>Caught on camera</h2><p>A guard joins, and everyone hits ${hotHit(R)} harder. Bets pay +2.</p>`, 'redb', pit ? 1300 : 950);
  },
  async endTurn() { $('#hint').textContent = ''; },
  async discardHand(e) { for (const h of H) { h.el.style.transform = `translate(${PILE.disc.x - 338}px,${PILE.disc.y - 590}px) scale(.2) rotate(40deg)`; h.el.style.opacity = 0; const el = h.el; setTimeout(() => el.remove(), 240); } if (H.length) sfx('draw'); H = []; V.discN = e.discard; paintMe(); await wait(170); },
  async act(e) {
    V.foes[e.id].shield = e.shield; paintFoe(e.id); const el = foeEl(e.id); el.classList.add('acting'); setTimeout(() => el.classList.remove('acting'), 500);
    if (['jackpot', 'pop', 'twelve', 'all'].includes(e.move)) { sfx('alarm'); await wait(350); }
    $('.body', el).animate([{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.05)', offset: 0.4 }, { transform: 'translateY(44px) scale(1.12)', offset: 0.7 }, { transform: 'none' }], { duration: 380 }); await wait(230);
  },
  async hurt(e) {
    if (e.sting && e.id) { const f = foeEl(e.id); if (f) jolt($('.body', f), 6); }
    V.hp = e.hp; V.shield = e.shield; V.tally.hpLost += e.lost; paintMe(); paintProgress(); const p = spot($('.who'));
    if (e.lost) { sfx('hurt'); vignette('red'); shake(6 + e.lost * 0.7, 300); floatText(p.x, p.y - 10, `-${e.lost}`, 'big blood'); jolt($('#me'), -10); } else { sfx('block'); floatText(p.x, p.y - 10, 'Blocked', 'blue'); shake(3, 120); }
    await wait(e.lost ? 210 : 150);
  },
  async eshield(e) { V.foes[e.id].shield = e.now; paintFoe(e.id); pop($('.fsh', foeEl(e.id)), 1.5); sfx('shield'); if (e.called) { const p = spot($('.body', foeEl(e.id))); floatText(p.x, p.y, `+${e.n} Shield`, 'blue'); } await wait(100); },
  async power(e) { V.foes[e.id].power = e.now; paintFoe(e.id); pop($('.tags', foeEl(e.id)), 1.3); if (e.ante || e.gloat) { const p = spot($('.body', foeEl(e.id))); floatText(p.x, p.y, e.gloat ? 'It enjoyed that' : 'Ante up', 'blood'); } sfx('heat'); await wait(180); },
  async steal(e) { V.foes[e.id].stolen = (V.foes[e.id].stolen || 0) + e.n; fly(icon('coin', 'gold'), spot($('.ch')), spot($('.body', foeEl(e.id))), { ms: 360 }); await wait(200); },
  async intent(e) { const real = R.combat.enemies.find(x => x.id === e.id); V.foes[e.id].move = real.move; V.foes[e.id].shaken = 0; paintFoe(e.id); $('.intent', foeEl(e.id)).animate([{ transform: 'scale(0)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 220 }); await wait(60); },

  async betWon(e) {
    const b = e.bet, from = spot($('#bets .live') || $('#bets'));
    await rakeGhost(false);
    sfx('win'); shake(9, 350);
    const lines = { hp: `Every enemy takes ${e.amount}`, chips: `+${e.amount} chips`, heal: `Heal ${e.amount} Health`, improve: `${b.stake.card ? spec(b.stake.card).title : 'Your card'} is improved for good`, card: `${b.stake.card ? spec(b.stake.card).title : 'Your card'} ${R.combat.phase === 'player' && !R.combat.over ? 'comes back' : 'comes back next turn'}, free${e.amount > 1 ? `, and plays ${e.amount} times` : ''}${e.extra ? `. +${e.extra} chips` : ''}` };
    const el = document.createElement('div'); el.className = 'jackpot';
    el.innerHTML = '<div class="rays"></div>';
    const words = document.createElement('div'); words.className = 'jackpot words-only';
    words.innerHTML = `<div class="strip"><small>${betTitle(b)}</small><h1>You win <span>x${b.mult}</span></h1><p>${lines[e.pay]}</p></div>`;
    stage.append(el, words);
    burst(640, 330, { n: 70 + 20 * b.mult, shape: 'chip', colors: GOLDS, speed: 820, up: 260, life: 1.4, size: 11 }); burst(from.x, from.y, { n: 30, colors: GOLDS });
    await wait(1050); for (const x of [el, words]) { x.classList.add('out'); setTimeout(() => x.remove(), 250); }
    V.bet = null; R.combat.lastResult = `Won: ${betTitle(b)}.`; paintBets();
    if (e.pay === 'hp') for (const x of $$('.foe:not(.gone)')) fly(icon('heart', 'red'), from, spot($('.body', x)), { ms: 260, scale: 1.4 });
    if (e.pay === 'chips') { for (let i = 0; i < 6; i++) setTimeout(() => $('.ch') && fly(icon('coin', 'gold'), { x: 640, y: 330 }, spot($('.ch')), { ms: 340, spin: 400 }), i * 45); }
    await wait(e.pay === 'card' ? 60 : 270);
  },
  async cashOut(e) { const n = spec(e.card).title; await banner(`<h2>${n} cashes in</h2><p>${e.pay === 'improve' ? 'It is improved for good.' : `You never needed it: +${e.amount} chips.`}</p>`, 'small', 900); },
  async betLost(e) {
    const b = e.bet; sfx('lose'); vignette('dark');
    const what = b.stake.kind === 'hp' ? `${b.stake.n} Health` : b.stake.kind === 'chips' ? `${b.stake.n} chips` : spec(b.stake.card).title;
    $('#bets .live')?.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(40px,-420px) rotate(14deg)', opacity: 0 }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
    await banner(`<h2>The house wins</h2><p>${betTitle(b)}. You lose ${b.stake.kind === 'card' ? what + ' for this fight' : 'the ' + what}.</p>`, 'lost', 1050);
    V.bet = null; paintBets();
  },
  async betPush(e) { sfx('chips'); await banner(`<h2>Stake returned</h2><p>${e.insured ? 'You were covered this time.' : R.combat.over ? 'The fight ended before the bet did.' : 'You folded in time.'}</p>`, 'small', 750); V.bet = null; paintBets(); },
  async fightWon() { await wait(250); },
  async dead() { sfx('death'); shake(20, 700); await wait(900); },
};

async function run(action) {
  if (busy) return false;
  R.events = [];
  const before = R.screen;
  if (!act(R, action)) return false;
  busy = true; hideTip(); sel = null; if (action.type !== 'bet') { slip = null; stakeCard = false; }
  $('#stage').classList.add('busy');
  const events = R.events; R.events = [];
  if (before === 'fight') {
    paintAim();
    for (const e of events) { try { await SHOW[e.t]?.(e); } catch (err) { console.error('show', e.t, err); } }
  }
  busy = false; $('#stage').classList.remove('busy');
  persist();
  if (R.screen !== 'fight' || before !== 'fight') { pending = null; route(); return true; }
  if (R.combat.over) { refresh(); await endFight(); return true; }
  R.combat.lastResult = R.combat.bet || R.combat.betsOpen ? null : R.combat.lastResult;
  refresh();
  if (pending) { const p = pending; pending = null; p(); }
  return true;
}
async function endFight() {
  busy = true; pending = null;
  if (R.combat.over === 'won') {
    const last = ENEMIES[R.enc.enemies[0]].final, heal = R.enc.kind !== 'boss' && !R.charms.includes('heart');
    sfx('fanfare'); burst(640, 300, { n: 60, shape: 'chip', colors: GOLDS, speed: 700, up: 300, life: 1.3 });
    if (!last) await banner(`<h2>Table cleared</h2><p>${heal ? `You catch your breath: +${CFG.afterFightHeal} Health.` : ''}${R.heat > 1 ? ' Heat halves.' : ''}</p>`, 'small', 900);
    else await wait(900);
  }
  busy = false;
  run({ type: 'leave' });
}

// ---------- player input in a fight ----------
const inFight = () => R && R.screen === 'fight' && scene.classList.contains('fight') && !R.combat.over;
/** While something is animating, remember the last thing asked for and do it next. */
function later(fn) { if (!busy) return false; pending = fn; return true; }

function pressCard(uid) {
  if (later(() => pressCard(uid))) return;
  const i = R.combat.hand.findIndex(k => k.uid === uid), card = R.combat.hand[i];
  if (!card || !inFight()) return;
  if (stakeCard) {
    if (spec(card).junk) return refuse(uid, 'An IOU is worth nothing');
    return run({ type: 'bet', offer: slip, stake: { kind: 'card', hand: i } });
  }
  const no = whyNot(R, card);
  if (no) return refuse(uid, no);
  if (slip !== null) { slip = null; paintBets(); }
  if (sel === uid) return fire();
  if (!spec(card).targeted) return run({ type: 'play', hand: i });
  sel = uid; sfx('lift'); layoutHand(); paintAim(); tick();
}
function refuse(uid, why) { sfx('no'); say(why); const h = H.find(x => x.uid === uid); h?.el.firstElementChild.animate([0, -8, 8, -5, 5, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 260 }); }
function fire(id) {
  const i = R.combat.hand.findIndex(k => k.uid === sel);
  if (i < 0) return;
  run({ type: 'play', hand: i, target: id ?? living(R)[aim]?.id });
}
function pressFoe(id) {
  if (busy) return;
  const i = living(R).findIndex(e => e.id === id);
  if (i < 0) return;
  aim = i;
  if (sel) fire(id); else { say('Pick a card first'); paintAim(); }
}
function pressSlip(i) {
  if (later(() => pressSlip(i))) return;
  if (!canBet(R) || !R.combat.offers[i]) return;
  slip = i; stakeCard = false; sel = null; sfx('click'); layoutHand(); paintAim(); paintBets(); tick();
}
function pressStake(kind) {
  if (busy || slip === null) return;
  const b = $(`[data-stake="${kind}"]`);
  if (b?.disabled) { sfx('no'); return say(kind === 'hp' ? 'Not enough Health' : 'Not enough chips'); }
  if (kind === 'card') { stakeCard = true; sfx('click'); paintBets(); paintHand(); paintAim(); return; }
  run({ type: 'bet', offer: slip, stake: { kind } });
}
function back() {
  if (busy) return;
  if (stakeCard) { stakeCard = false; paintBets(); paintHand(); paintAim(); } else if (slip !== null) { slip = null; paintBets(); } else if (sel) { sel = null; layoutHand(); paintAim(); }
  tick();
}
function pressBribe() {
  if (busy || !inFight() || $('#heat').classList.contains('hide')) return;
  if (R.combat.bribed) return say('One bribe a turn');
  if (!R.heat) return say('No Heat to cool');
  if (R.chips < CFG.bribeCost) return say(`A bribe costs ${CFG.bribeCost} chips`);
  run({ type: 'bribe' });
}
function pressEnd() { if (later(pressEnd)) return; if (inFight()) { sfx('click'); run({ type: 'end' }); } }

// ---------- teaching notes ----------
let tip = null;
const gate = () => ({ r: R, c: R.combat, slip, lesson: R.lesson, taught: R.tutorial });
function hideTip() { $('#tip').hidden = true; $$('.lit').forEach(e => e.classList.remove('lit')); }
function markTip(id) { seenTips.add(id); }
function tick() {
  if (busy || !R || R.screen !== 'fight' || !scene.classList.contains('fight') || over.innerHTML) return hideTip();
  const g = gate();
  if (tip && ((tip.until && tip.until(g)) || !tip.when(g))) { if (tip.until?.(g)) markTip(tip.id); tip = null; }
  if (!tip) tip = TIPS.find(t => !seenTips.has(t.id) && !(t.until && t.until(g)) && t.when(g) && $(t.at)) || null;
  hideTip();
  if (!tip) return;
  const target = $(tip.at), el = $('#tip');
  if (!target) return;
  target.classList.add('lit');
  el.innerHTML = `<p>${tip.text}</p>${tip.ok ? '<button type="button" data-ok>Got it <kbd>Space</kbd></button>' : ''}`;
  el.className = tip.side; el.hidden = false;
  requestAnimationFrame(() => {
    const p = spot(target), w = el.offsetWidth, h = el.offsetHeight;
    let x = p.x - w / 2, y = p.y - h / 2;
    if (tip?.side === 'right') x = p.x + p.w / 2 + 20; if (tip?.side === 'left') x = p.x - p.w / 2 - w - 20; if (tip?.side === 'top') y = target.closest('#hand') ? 428 - h : p.y - p.h / 2 - h - 20;
    el.style.left = Math.max(8, Math.min(1272 - w, x)) + 'px'; el.style.top = Math.max(8, Math.min(712 - h, y)) + 'px';
  });
}
function okTip() { if (!tip?.ok || $('#tip').hidden) return false; markTip(tip.id); tip = null; sfx('click'); tick(); return true; }

// ---------- the other screens ----------
function route() {
  over.innerHTML = ''; hideTip(); tip = null;
  if (R.screen === 'fight') enterFight(); else menus[R.screen]();
}
async function enterFight(quick) {
  const f = R.enc, boss = f.kind === 'boss', hand = R.combat.hand;
  buildFight(); H = [];
  busy = true;
  paintMe(); paintHeat(); paintBets(); for (const id in V.foes) paintFoe(+id);
  if (!quick) {
    if (boss) sfx('boss'); else sfx('flip');
    $$('.foe .body').forEach(b => b.animate([{ transform: 'translateY(-60px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-out' }));
    await banner(`${f.kind === 'elite' ? '<small>High roller</small>' : boss ? '<small>Boss</small>' : ''}<h2>${f.place}</h2><p>${f.line}</p>`, f.kind === 'fight' ? 'intro' : 'redb', boss ? 1500 : 1000);
  }
  for (const k of hand) { makeCard(k, PILE.draw); void $('#hand').offsetWidth; layoutHand(); sfx('draw'); await wait(60); }
  paintBets(true);
  busy = false; refresh();
  if (pending) { const p = pending; pending = null; p(); }
}
const purse = () => `<div class="purse"><span class="hpv">${icon('heart')}<b>${R.hp}</b> / ${R.maxHp}</span><span class="chv">${icon('coin')}<b>${R.chips}</b> chips</span><span class="htv">${icon('flame')}<b>${R.heat}</b> Heat</span></div>`;
function frame(cls, body, keys = null) { toast.className = ''; scene.className = cls; scene.innerHTML = backdrop + body; screenKeys = keys; }
function menu(cls, body, keys) { frame(`menu z${R.zone} ${cls}`, `${topBar()}${purse()}<main>${body}</main>`, keys); persist(); }
const once = fn => { let done; return (...a) => { if (!done && !busy) { done = true; fn(...a); } }; };
function chooseThen(sel_, i, then) {
  busy = true; const els = $$(sel_); sfx('pick');
  els.forEach((el, j) => (el.classList.add(j === i ? 'taken' : 'left')));
  if (els[i]) { const p = spot(els[i]); burst(p.x, p.y, { n: 30, colors: GOLDS, speed: 420 }); }
  setTimeout(() => { busy = false; then(); }, 430);
}
let meta = freshMeta();
try { meta = { ...meta, ...JSON.parse(load('meta') || '{}') }; } catch { /* start fresh */ }
const menus = makeMenus({
  get R() { return R; }, get meta() { return meta; }, set keys(k) { screenKeys = k; }, lastHero: load('hero') || 'sharp',
  frame, menu, run, once, chooseThen, say, GOLDS, muteButton,
  saveMeta(m) { meta = m; save('meta', JSON.stringify(m)); save('taught', '1'); save('tips', JSON.stringify([...seenTips])); },
  dropRun: () => drop('run'),
  taught: () => load('taught') === '1',
  kept() { try { const k = JSON.parse(load('run')); return k?.v === 2 && !['won', 'lost'].includes(k.screen) ? k : null; } catch { return null; } },
  start(o) {
    wake(); if (o.tutorial) seenTips.clear();
    save('hero', o.hero);
    const seed = o.seed || params.get('seed') || Math.random().toString(36).slice(2, 8).toUpperCase();
    R = newRun(seed, { locked: o.daily ? [] : lockedIds(meta), ...o }); R.events = []; pending = null; persist(); route();
  },
  resume(k) { wake(); R = k; R.events = []; if (R.screen === 'fight') { if (R.combat.over) { buildFight(); refresh(); endFight(); } else enterFight(true); } else route(); },
});
function titleScreen() { R = null; menus.title(); }

// ---------- overlays ----------
function overlay(html) { sfx('click'); over.innerHTML = `<div class="sheet">${html}<button class="gold" data-close type="button">Close <kbd>Esc</kbd></button></div>`; hideTip(); }
function closeOverlay() { over.innerHTML = ''; tick(); }
const byName = l => [...l].sort((a, b) => CARDS[a.id].suit.localeCompare(CARDS[b.id].suit) || a.id.localeCompare(b.id));
function deckSheet() {
  if (!R) return;
  const list = byName(R.deck), n = list.length, k = n > 30 ? 0.5 : n > 24 ? 0.58 : n > 14 ? 0.68 : 0.84;
  overlay(`<h2>Your deck: ${n} cards</h2><div class="grid" style="--k:${k}">${list.map(c => `<div class="cell">${cardHtml(c, null, { tag: 'div' })}</div>`).join('')}</div>${R.charms.length ? `<div class="had list">${R.charms.map(c => `<span>${charmArt(c)}<em><b>${CHARMS[c].name}.</b> ${CHARMS[c].text}</em></span>`).join('')}</div>` : ''}`);
}
function helpSheet() {
  overlay(`<h2>How it works</h2><div class="help">
    <p><b>Your turn.</b> Draw 5 cards, spend 3 energy, end the turn. Shield lasts until your next turn. The number on each card is its full damage right now, every bonus counted. &ldquo;Gets in&rdquo; is what is left after enemy Shield.</p>
    <p><b>Bets.</b> Before your first card you may bet on the turn. Win and it pays the multiplier. Lose and the stake is gone. Damage bets count hits that land on Shield.</p>
    <p><b>Stakes.</b> Health wins damage to every enemy. Chips win chips. A card comes back free and plays up to ${CFG.cardPlays} times (Tricks add their Heat each time), and spare x pays chips; lose it and an IOU takes its place for the fight. If a bet ends the fight, Health heals you instead, and a card is improved for good at x${CFG.endImprove} or more, or pays chips.</p>
    <p><b>Heat.</b> Tricks raise it. A turn without Tricks cools it by ${CFG.coolClean}. A bribe cools it by ${CFG.bribeCool}. At 10, any more burns you for 2 Health a point. It halves after each fight. After turn ${R ? patience(R) : CFG.patience}, enemies hit harder every turn. A guard and the Pit Boss can each come once a fight, and leave when the others fall.</p>
    <p><b>Chips.</b> Use them for bets, bribes and Coin cards. Spend them in shops too. Before each boss, spare chips can cut its Health.</p>
    ${R ? `<p><b>${HEROES[R.hero].name}: ${HEROES[R.hero].perk}.</b> ${HEROES[R.hero].perkText}</p>` : ''}
    <div class="keys"><span><kbd>1</kbd> to <kbd>9</kbd> pick a card</span><span><kbd>Q</kbd><kbd>W</kbd><kbd>R</kbd> pick a bet, then a stake</span><span><kbd>E</kbd> end turn</span><span><kbd>T</kbd> bribe</span><span><kbd>Tab</kbd> switch enemy, then the card's number again</span><span><kbd>Esc</kbd> back</span></div></div>`);
}

// ---------- clicks and keys ----------
stage.addEventListener('click', ev => {
  wake();
  const q = s => ev.target.closest(s);
  if (q('[data-close]') || ev.target === over) return closeOverlay();
  if (over.innerHTML) return;
  if (q('#b-mute')) { const m = toggleMute(); $('#b-mute').innerHTML = `${icon(m ? 'mute' : 'sound')}<kbd>M</kbd>`; return; }
  if (q('#b-deck')) return deckSheet();
  if (q('#b-help')) return helpSheet();
  if (q('[data-ok]')) return void okTip();
  if (!inFight()) return;
  let e;
  if ((e = q('#hand .card'))) return pressCard(+e.dataset.uid);
  if ((e = q('.foe'))) return pressFoe(+e.dataset.id);
  if ((e = q('[data-slip]'))) return pressSlip(+e.dataset.slip);
  if ((e = q('[data-stake]'))) return pressStake(e.dataset.stake);
  if (q('[data-back]')) return back();
  if (q('#bribe')) return pressBribe();
  if (q('#end')) return pressEnd();
  if (sel) back();
});
addEventListener('keydown', ev => {
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
  if (ev.repeat && k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'ArrowUp' && k !== 'ArrowDown') return;
  wake();
  if ([' ', 'Enter', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) ev.preventDefault();
  if (k === 'm') return $('#b-mute')?.click();
  if (over.innerHTML) { if (['Escape', 'Enter', ' ', 'v', 'h'].includes(k)) closeOverlay(); return; }
  if (R && k === 'v') return deckSheet();
  if (R && (k === 'h' || k === '?')) return helpSheet();
  if (!inFight()) return void (busy || screenKeys?.(k));
  if (/^[1-9]$/.test(k)) { const c = R.combat.hand[+k - 1]; if (c) pressCard(c.uid); return; }
  if (k === 'e') return pressEnd();
  if (k === 't' || k === 'b') return pressBribe();
  if (k === 'Escape') return back();
  // Bets sit right under the number row (E, in between, ends the turn). A S D still work.
  if ('qwrasd'.includes(k)) { const i = 'qwrasd'.indexOf(k) % 3; return slip !== null && !stakeCard ? pressStake(['hp', 'chips', 'card'][i]) : pressSlip(i); }
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Tab') { const n = living(R).length; aim = (aim + (k === 'ArrowLeft' ? n - 1 : 1)) % n; return paintAim(); }
  if (k === 'Enter' || k === ' ') { if (sel) return busy || fire(); okTip(); }
});

document.fonts?.ready.then(titleScreen, titleScreen);
