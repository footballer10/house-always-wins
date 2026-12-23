// Every screen that is not a fight. `g` is what main.js lends us: the run, the frame, and `run(action)`.
import { tollValue, restValue, score } from '../rules/run.js';
import { CFG } from '../rules/config.js';
import { spec, CARDS } from '../rules/cards/index.js';
import { CHARMS } from '../rules/charms.js';
import { ENEMIES, ZONES } from '../rules/enemies.js';
import { EVENTS } from '../rules/events.js';
import { HEROES } from '../rules/heroes.js';
import { openStops } from '../rules/map.js';
import { fullHp } from '../rules/combat.js';
import { HERO_NEEDS, heroOpen, levelOpen, nextStep, STEPS, finishRun, dailyRun, MAX_LEVEL } from '../rules/unlocks.js';
import { icon, charmArt, enemyArt, heroArt, logoArt, bigArt } from './art.js';
import { cardHtml } from './text.js';
import { play as sfx } from './audio.js';
import { spot, burst } from './fx.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const STOP = {
  fight: { icon: 'blade', name: 'Fight' }, elite: { icon: 'skull', name: 'High roller' }, event: { icon: 'what', name: 'Surprise' },
  shop: { icon: 'coin', name: 'Shop' }, rest: { icon: 'cup', name: 'Rest' }, boss: { icon: 'crown', name: 'Boss' },
};
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function makeMenus(g) {
  const { menu, frame, run, once, chooseThen, GOLDS } = g;
  const choice = (n, cls, art, title, text, off) => `<button type="button" class="choice ${cls}" ${off ? 'disabled' : ''}><span>${art}</span><b>${title}</b><em>${text}</em><kbd>${n}</kbd></button>`;

  function map() {
    const R = g.R, open = openStops(R), row = R.at ? R.at.row + 1 : 0;
    const X = i => 92 + i * 152, Y = (n, i) => 262 + (i - (n - 1) / 2) * 136;
    const paths = R.map.flatMap((r, a) => (R.map[a + 1] ? r.flatMap(n => n.to.map(j => {
      const now = a === row - 1 && R.at.i === n.i, was = n.done && R.map[a + 1][j].done;
      return `<path class="${now ? 'now' : was ? 'was' : ''}" d="M${X(a)} ${Y(r.length, n.i)}L${X(a + 1)} ${Y(R.map[a + 1].length, j)}"/>`;
    })) : [])).join('');
    const boss = ZONES[R.zone].boss.enemies[0];
    const stops = R.map.flatMap((r, a) => r.map(n => {
      const can = a === row && open.includes(n.i), key = can ? open.indexOf(n.i) + 1 : 0, here = R.at && R.at.row === a && R.at.i === n.i;
      return `<button type="button" class="stop s-${n.type} ${can ? 'can' : ''} ${n.done ? 'done' : ''} ${a < row && !n.done ? 'missed' : ''}" ${can ? `data-go="${n.i}"` : 'disabled'} style="left:${X(a)}px;top:${Y(r.length, n.i)}px">
        ${here ? `<i class="you">${heroArt(R.hero)}</i>` : n.type === 'boss' ? `<i class="bosspic">${enemyArt(boss)}</i>` : icon(STOP[n.type].icon)}<span>${n.type === 'boss' ? ENEMIES[boss].name : STOP[n.type].name}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`;
    })).join('');
    const go = once(i => { sfx('step'); run({ type: 'go', stop: i }); });
    menu('map', `<div class="maphead"><h1>${ZONES[R.zone].name}</h1><p class="sub">${R.at ? 'Where next?' : ZONES[R.zone].line + ' Pick a way in.'}</p></div>
      <div class="board"><svg viewBox="0 0 1100 524">${paths}</svg>${stops}</div>
      <div class="legend"><span>${icon('skull')}High rollers are tougher and leave a charm.</span><span>${icon('coin')}Shops take chips.</span><span>${icon('cup')}Rest to heal or improve a card.</span></div>`,
      k => { const i = open[+k - 1]; if (i !== undefined) go(i); else if (k === 'Enter' && open.length === 1) go(open[0]); });
    $$('[data-go]').forEach(b => (b.onclick = () => go(+b.dataset.go)));
  }
  function arrive() {
    const R = g.R, z = ZONES[R.zone], go = once(() => run({ type: 'arrived' }));
    menu('arrive', `<div class="tower">${ZONES.map((x, i) => `<div class="${i === R.zone ? 'now' : i < R.zone ? 'done' : ''}"><b>${i + 1}</b>${x.name}</div>`).reverse().join('')}</div>
      <div><p class="sub">The lift goes up. You patch yourself together on the way.</p><h1>${z.name}</h1><p class="sub">${z.line}</p><button class="gold huge" id="go" type="button">Step out <kbd>Enter</kbd></button></div>`, k => { if (k === 'Enter' || k === ' ') go(); });
    $('#go').onclick = go; sfx('flip');
  }
  function card() {
    const R = g.R, pick = once(i => (i === null ? run({ type: 'card', pick: null }) : chooseThen('.offer .card', i, () => run({ type: 'card', pick: i }))));
    menu('cards', `<h1>Take a card</h1><p class="sub">${R.loot ? `You swept up ${R.loot} chips. ` : ''}The card joins your deck of ${R.deck.length} for the rest of the run.</p>
      <div class="offer">${R.offer.map((id, i) => cardHtml({ id }, null, { key: i + 1, cls: 'big' })).join('')}</div>
      <button class="plain" id="skip" type="button">Take nothing <kbd>0</kbd></button>`, k => { if (g.R.offer?.[+k - 1]) pick(+k - 1); if (k === '0') pick(null); });
    $$('.offer .card').forEach((el, i) => { el.onclick = () => pick(i); el.style.setProperty('--i', i); }); $('#skip').onclick = () => pick(null);
  }
  function charm() {
    const R = g.R, big = CHARMS[R.offer[0]].boss, pick = once(i => chooseThen('.offer .charmcard', i, () => run({ type: 'charm', pick: i })));
    menu('charmpick', `<h1>${big ? 'The boss’s own charm' : 'A lucky charm'}</h1><p class="sub">${big ? 'Powerful, and every one has a catch. Choose with care.' : 'Someone left these at the table. Pocket one for the rest of the run.'}</p>
      <div class="offer">${R.offer.map((id, i) => `<button type="button" class="charmcard" style="--i:${i}">${charmArt(id)}<b>${CHARMS[id].name}</b><span>${CHARMS[id].text}</span><kbd>${i + 1}</kbd></button>`).join('')}</div>`, k => { if (g.R.offer?.[+k - 1]) pick(+k - 1); });
    $$('.charmcard').forEach((el, i) => (el.onclick = () => pick(i)));
  }
  function rest() {
    const R = g.R, n = restValue(R), all = R.deck.every(k => k.up);
    const heal = once(() => chooseThen('.offer .choice', 0, () => run({ type: 'heal' }))), prac = once(() => { sfx('click'); run({ type: 'practice' }); });
    menu('rest', `<h1>The back stairs</h1><p class="sub">Nobody is watching. You have time for one thing.</p><div class="offer">
      ${choice(1, 'heal', icon('heart'), 'Rest', n ? `Heal ${Math.min(n, R.maxHp - R.hp)} Health` : 'The Skeleton Key keeps you awake', !n)}
      ${choice(2, 'imp', icon('trick'), 'Practice', 'Improve one card for good', all && n)}</div>`, k => { if (k === '1' && n) heal(); if (k === '2') prac(); });
    $('.heal').onclick = heal; $('.imp').onclick = prac;
  }
  /** Choose one card from the deck: to improve, remove or copy. */
  function pickCard(what, done, back) {
    const words = { improve: ['Improve a card', 'Improve this card'], remove: ['Remove a card', 'Remove this card'], copy: ['Copy a card', 'Copy this card'] }[what];
    const cards = g.R.deck.filter(k => what !== 'improve' || !k.up).sort((a, b) => 'bsct'.indexOf(CARDS[a.id].suit[0]) - 'bsct'.indexOf(CARDS[b.id].suit[0]) || a.id.localeCompare(b.id)), groups = [], key = k => k.id + (k.up ? '+' : '');
    for (const k of cards) if (!groups.some(x => key(x) === key(k))) groups.push(k);
    let at = 0;
    const finish = once(done), count = k => cards.filter(c => key(c) === key(k)).length;
    const show = i => {
      at = (i + groups.length) % groups.length; const k = groups[at];
      $$('.mini').forEach((m, j) => m.classList.toggle('now', j === at));
      $('.compare').innerHTML = cardHtml(k, null, { tag: 'div', cls: 'big' }) + (what === 'improve' ? `<div class="arrow">${icon('up')}</div>${cardHtml({ ...k, up: true }, null, { tag: 'div', cls: 'big' })}` : '');
    };
    const yes = () => { sfx(what === 'remove' ? 'flip' : 'win'); const p = spot($$('.compare .card').at(-1)); burst(p.x, p.y, { n: 50, colors: what === 'remove' ? ['#ff8a2b', '#ffe07a', '#dc3350'] : GOLDS }); setTimeout(() => finish(groups[at].uid), 450); };
    menu('improve', `<h1>${words[0]}</h1><div class="split"><div class="minis ${groups.length > 8 ? 'two' : ''}">${groups.map((k, i) => `<button type="button" class="mini ${spec(k).suit}" data-i="${i}">${icon(spec(k).suit)}${spec(k).title}${count(k) > 1 ? ` <small>x${count(k)}</small>` : ''}</button>`).join('')}</div>
      <div class="cmp"><div class="compare"></div><div class="acts">${back ? '<button class="plain" id="nope" type="button">Back <kbd>Esc</kbd></button>' : ''}<button class="gold" id="yes" type="button">${words[1]} <kbd>Enter</kbd></button></div></div></div><p class="sub">Click a card on the left, or use the arrow keys.</p>`,
      k => { if (k === 'ArrowDown' || k === 'ArrowRight') { sfx('lift'); show(at + 1); } if (k === 'ArrowUp' || k === 'ArrowLeft') { sfx('lift'); show(at - 1); } if (k === 'Escape') back?.(); if (k === 'Enter') yes(); });
    $$('.mini').forEach((m, i) => (m.onclick = () => { sfx('lift'); show(i); })); $('#yes').onclick = yes; if (back) $('#nope').onclick = back;
    show(0);
  }
  const pick = () => pickCard(g.R.offer, uid => run({ type: 'pick', uid }), g.R.offer === 'improve' ? null : () => run({ type: 'pick', uid: null }));

  function shop() {
    const R = g.R, leave = once(() => { sfx('step'); run({ type: 'done' }); });
    const why = x => (x.sold ? 'Sold' : x.price > R.chips ? 'Too dear' : x.kind === 'heal' && R.hp >= R.maxHp ? 'Full Health' : x.kind === 'remove' && R.deck.length <= 5 ? 'Deck too thin' : '');
    const tag = x => `<span class="tag ${why(x) ? 'no' : ''}">${why(x) || icon('coin') + x.price}</span>`;
    const buy = i => {
      const x = g.R.offer[i]; if (!x) return;
      if (why(x)) { sfx('no'); return g.say(why(x)); }
      if (x.kind === 'remove') { sfx('click'); return pickCard('remove', uid => run({ type: 'buy', item: i, uid }).then(() => sfx('chips')), shop); }
      sfx('chips'); run({ type: 'buy', item: i }).then(() => { const el = $$('[data-buy]')[i]; if (el) { const p = spot(el); burst(p.x, p.y, { n: 24, shape: 'chip', colors: GOLDS, speed: 320 }); } });
    };
    const row = kinds => R.offer.map((x, i) => [x, i]).filter(([x]) => kinds.includes(x.kind));
    menu('shop', `<h1>The Pawn Counter</h1><p class="sub">Everything here belonged to someone who lost.</p>
      <div class="shelf">${row(['card']).map(([x, i]) => `<div class="ware ${why(x) ? 'off' : ''}">${cardHtml({ id: x.id }, null, { key: i + 1 }).replace('<button', `<button data-buy="${i}"`)}${tag(x)}</div>`).join('')}</div>
      <div class="shelf low">${row(['charm', 'remove', 'heal']).map(([x, i]) => `<button type="button" class="ware wide ${why(x) ? 'off' : ''}" data-buy="${i}">${x.kind === 'charm' ? charmArt(x.id) : icon(x.kind === 'heal' ? 'heart' : 'junk', x.kind === 'heal' ? 'red' : '')}<span><b>${x.kind === 'charm' ? CHARMS[x.id].name : x.kind === 'heal' ? 'Patch up' : 'Forget a card'}</b>${x.kind === 'charm' ? CHARMS[x.id].text : x.kind === 'heal' ? `Heal ${CFG.price.healN} Health.` : 'Remove one card from your deck.'}</span>${tag(x)}<kbd>${i + 1}</kbd></button>`).join('')}</div>
      <button class="gold" id="leave" type="button">Leave <kbd>Enter</kbd></button>`, k => { if (/^[1-9]$/.test(k)) buy(+k - 1); if (k === 'Enter' || k === '0') leave(); });
    // cards sit before the other wares in the offer, so page order matches the numbers
    $$('[data-buy]').forEach(b => (b.onclick = () => buy(+b.dataset.buy))); $('#leave').onclick = leave;
  }
  function event() {
    const R = g.R, e = EVENTS[R.offer], art = e.art === 'slot' ? enemyArt('slot') : bigArt(e.art);
    if (R.result) {
      const go = once(() => { sfx('click'); run({ type: 'done' }); }), l = R.result.lucky;
      menu('event', `<div class="scene-art">${art}</div><div class="tale"><h1>${l === null ? e.title : l ? 'Lucky' : 'Not your night'}</h1><p class="got">${R.result.got.join('<br>') || 'You leave with nothing.'}</p><button class="gold" id="go" type="button">Move on <kbd>Enter</kbd></button></div>`, k => { if (k === 'Enter' || k === ' ') go(); });
      if (l !== null) sfx(l ? 'win' : 'lose');
      $('#go').onclick = go; return;
    }
    const go = once(i => { sfx('pick'); run({ type: 'choose', pick: i }); }), can = o => !o.need || R[o.need[0]] >= o.need[1];
    const press = i => { const o = e.options[i]; if (!o) return; if (!can(o)) { sfx('no'); return g.say(`Needs ${o.need[1]} chips`); } go(i); };
    menu('event', `<div class="scene-art">${art}</div><div class="tale"><h1>${e.title}</h1><p class="sub">${e.text}</p>
      <div class="opts">${e.options.map((o, i) => `<button type="button" class="opt ${can(o) ? '' : 'off'}"><kbd>${i + 1}</kbd><span><b>${o.label}</b>${can(o) ? o.note : `You need ${o.need[1]} chips.`}</span></button>`).join('')}</div></div>`, k => press(+k - 1));
    $$('.opt').forEach((b, i) => (b.onclick = () => press(i)));
  }
  function toll() {
    const R = g.R, boss = ZONES[R.zone].boss, kind = boss.enemies[0], name = ENEMIES[kind].name;
    const v = tollValue(R), spare = R.chips - CFG.tollKeep, go = once(pay => { sfx(pay ? 'chips' : 'click'); run({ type: 'toll', pay }); });
    const debt = fullHp(R, kind, boss.kHp), off = Math.min(v, debt - Math.floor(debt / 2) - 1);
    menu('toll', `<h1>Pay down the debt</h1><p class="sub">${name} holds ${debt} of your debt. That is its Health. The house takes a cut: ${CFG.tollRate} chips clear 1.</p><div class="offer">
      ${choice(1, 'paydebt', icon('coin'), `Pay ${spare} chips`, `The fight starts at ${debt - off} instead of ${debt}. You keep ${CFG.tollKeep} chips.`)}
      ${choice(2, 'keep', icon('trick'), 'Keep your chips', `Save all ${R.chips} for bets, bribes and the next shop.`)}</div>`, k => { if (k === '1') go(true); if (k === '2') go(false); });
    $('.paydebt').onclick = () => go(true); $('.keep').onclick = () => go(false);
  }
  function end() {
    const R = g.R, won = R.screen === 'won', s = R.stats, best = g.meta.best[R.hero] || 0;
    const res = finishRun(g.meta, R); g.saveMeta(res.meta); g.dropRun();
    const step = nextStep(res.meta), from = step ? (STEPS[STEPS.indexOf(step) - 1]?.at || 0) : 0, foe = R.combat.enemies[0], boss = R.enc.kind === 'boss';
    frame('menu ending ' + (won ? 'win' : 'loss'), `<main><h1>${won ? 'Debt cleared' : 'The house wins'}</h1>
      <p class="sub">${won ? 'The doors open. Nobody has ever seen them do that before.' : `${s.killer} finished you in ${R.enc.place}${boss ? `, with ${foe.hp} debt left to pay` : ''}.`}</p>
      <div class="recap">${[[res.points, R.daily ? 'daily score' : res.points > best ? 'points, a new best' : 'points'], [R.fights + (won ? 0 : 0), 'fights won'], [`${s.betsWon}/${s.bets}`, 'bets won'], [s.bestMult ? `x${s.bestMult}` : 'none', 'best payout'], [s.bestHit, 'biggest hit'], [s.tricks, 'Tricks played'], [s.turns, 'turns']].map(([a, b], i) => `<div style="--i:${i}"><b>${a}</b><span>${b}</span></div>`).join('')}</div>
      ${R.charms.length ? `<div class="had${R.charms.length > 6 ? ' many' : ''}">${R.charms.map(c => `<span>${charmArt(c)}${CHARMS[c].name}</span>`).join('')}</div>` : ''}
      ${res.news.length ? `<div class="news${res.news.length > 3 ? ' many' : ''}">${res.news.map(n => `<p>${icon('trick')}${n}</p>`).join('')}</div>` : ''}
      ${step ? `<div class="nextup"><span>Next finds at ${step.at} points</span><div class="prog"><i style="width:${100 * (res.meta.points - from) / (step.at - from)}%"></i><span>${res.meta.points} / ${step.at}</span></div></div>` : ''}
      <div class="btns"><button class="gold huge" id="again" type="button">Play again <kbd>Enter</kbd></button><button class="plain" id="home" type="button">Title <kbd>Esc</kbd></button></div></main>`);
    const go = once(() => pickHero()), home = once(() => title()); $('#again').onclick = go; $('#home').onclick = home;
    g.keys = k => { if (k === 'Enter' || k === ' ') go(); if (k === 'Escape') home(); };
    if (won) { sfx('win'); sfx('fanfare'); [0, 350, 700].forEach(t => setTimeout(() => burst(300 + Math.random() * 680, 260, { n: 80, shape: 'chip', colors: GOLDS, speed: 760, up: 320, life: 1.7, size: 12 }), t)); }
    void score;
  }
  function pickHero(hero = g.lastHero, level) {
    const m = g.meta, ids = Object.keys(HEROES), day = today(), d = dailyRun(day);
    if (!heroOpen(m, hero)) hero = 'sharp';
    const top = levelOpen(m, hero); level = Math.max(0, Math.min(top, level ?? top));
    const go = once(() => g.start({ hero, level })), daily = once(() => g.start({ ...d, level: 0 }));
    const set = (h, l) => { if (!heroOpen(m, h)) { sfx('no'); return g.say(`${HERO_NEEDS[h].text} to unlock`); } sfx('lift'); g.lastHero = h; pickHero(h, l); };
    frame('menu heroes', `<main><h1>Who is playing?</h1><div class="four">${ids.map((h, i) => {
      const H = HEROES[h], open = heroOpen(m, h);
      return `<button type="button" class="herocard ${h === hero ? 'on' : ''} ${open ? '' : 'shut'}" data-hero="${h}"><div class="pic">${heroArt(h)}</div><b>${H.name}</b>${open ? `<em>${H.style}</em><p><strong>${H.perk}.</strong> ${H.perkText}</p><small>${icon('heart')}${H.hp} ${icon('coin')}${H.chips}${m.best[h] ? ` <u>Best ${m.best[h]}</u>` : ''}</small>` : `<em>Locked</em><p>${HERO_NEEDS[h].text} to unlock.</p>`}<kbd>${i + 1}</kbd></button>`;
    }).join('')}</div>
      <div class="stakesrow">${top ? `<button class="plain" data-lv="-1" type="button">&minus;</button><span><b>Stakes ${level}</b> ${level ? `Enemies have ${level * 8}% more Health and hit ${level * 5}% harder` : 'The normal game'}</span><button class="plain" data-lv="1" type="button">+</button><span class="dimmed">Up and down arrows</span>` : `<span class="dimmed">Win a run to raise the Stakes. There are ${MAX_LEVEL} levels.</span>`}</div>
      <div class="btns"><button class="gold huge" id="go" type="button">Take a seat <kbd>Enter</kbd></button><button class="plain dailyb" id="daily" type="button"><b>Daily run <kbd>D</kbd></b><span>${HEROES[d.hero].name}, same cards for everyone today.${m.daily[day] ? ` Your best: ${m.daily[day]}` : ''}</span></button><button class="plain" id="home" type="button">Back <kbd>Esc</kbd></button></div></main>`);
    $$('[data-hero]').forEach(b => (b.onclick = () => (b.dataset.hero === hero ? go() : set(b.dataset.hero))));
    $$('[data-lv]').forEach(b => (b.onclick = () => set(hero, level + +b.dataset.lv)));
    $('#go').onclick = go; $('#daily').onclick = daily; $('#home').onclick = title;
    g.keys = k => {
      if (/^[1-4]$/.test(k)) set(ids[+k - 1]); if (k === 'Enter' || k === ' ') go(); if (k === 'd') daily(); if (k === 'Escape') title();
      if (k === 'ArrowUp' && top) set(hero, level + 1); if (k === 'ArrowDown' && top) set(hero, level - 1);
      if (k === 'ArrowLeft' || k === 'ArrowRight') { const o = ids.filter(h => heroOpen(m, h)); set(o[(o.indexOf(hero) + (k === 'ArrowLeft' ? o.length - 1 : 1)) % o.length]); }
    };
  }
  function title() {
    const taught = g.taught(), kept = g.kept();
    frame('menu title', `<main>${logoArt()}<h1>House<br>Always Wins</h1><p class="sub">You owe a debt to a casino that never lets anyone leave.</p>
      <div class="btns">${kept ? '<button class="gold huge" id="resume" type="button">Continue your run <kbd>Enter</kbd></button>' : ''}<button class="${kept ? 'plain' : 'gold huge'}" id="go" type="button">${kept ? 'New run <kbd>N</kbd>' : 'Take a seat <kbd>Enter</kbd>'}</button></div>
      <button class="plain small" id="alt" type="button">${taught ? 'Play the lesson' : 'Skip the lesson'} <kbd>L</kbd></button>
      <p class="fine">Click, or use the keyboard. No real money, ever.</p></main>${g.muteButton()}`);
    const lesson = once(() => g.start({ hero: 'sharp', tutorial: true })), pickH = once(() => pickHero()), res = once(() => g.resume(kept));
    const go = taught ? pickH : lesson, alt = taught ? lesson : pickH;
    $('#go').onclick = go; $('#alt').onclick = alt; if (kept) $('#resume').onclick = res;
    g.keys = k => { if (k === 'Enter' || k === ' ') (kept ? res : go)(); if (k === 'n' && kept) go(); if (k === 'l') alt(); };
  }
  return { map, arrive, card, charm, rest, pick, shop, event, toll, won: end, lost: end, title };
}
