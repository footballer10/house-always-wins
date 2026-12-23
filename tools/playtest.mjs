// Plays the built game in a real browser with real clicks and key presses, using
// the computer player's plans, and saves screenshots. Usage:
//   node tools/playtest.mjs <seed> <outDir> [--keys] [--lesson] [--reckless] [--hero=sharp] [--level=N] [--daily] [--w=1280 --h=720]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { planTurn, menuAction } from '../src/rules/bot.js';
const { chromium } = createRequire('/opt/x.js')('playwright');
const [seed = 'A1', out = 'shots'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +(opt.w || 1280), height: +(opt.h || 720) } });
const problems = [];
page.on('console', m => m.type() === 'error' && problems.push(m.text()));
page.on('pageerror', e => problems.push(e.stack));
let n = 0; const taken = {};
const shot = async (name, max = 1) => { if ((taken[name] = (taken[name] || 0) + 1) > max) return; await page.screenshot({ path: `${out}/${String(n++).padStart(2, '0')}-${name}.png` }); };
const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__haw.run)));
const idle = async () => { for (let i = 0; i < 400; i++) { if (!(await page.evaluate(() => window.__haw.busy))) { await page.waitForTimeout(30); if (!(await page.evaluate(() => window.__haw.busy))) return; } await page.waitForTimeout(40); } problems.push('stuck busy'); };
const moments = async () => { for (const [q, name, max] of [['.words-only', 'betwon', 2], ['.banner.lost', 'betlost', 1], ['.banner.redb', 'red', 4], ['.vig.red', 'hurt', 1]]) if (await page.$(q)) { await page.waitForTimeout((name === 'betwon' ? 320 : 120) / (opt.speed || 1)); await shot(name, max); } };
const settle = async () => { for (let i = 0; i < 160; i++) { await moments(); if (!(await page.evaluate(() => window.__haw.busy))) return idle(); await page.waitForTimeout(60); } };
const heroes = ['sharp', 'bouncer', 'heiress', 'seer'], fresh = opt.lesson;
if (!fresh) await page.addInitScript(l => { if (!localStorage.getItem('haw.meta')) { localStorage.setItem('haw.taught', '1'); localStorage.setItem('haw.meta', JSON.stringify({ runs: 5, wins: 1, points: 300, bosses: 2, levels: { sharp: l, bouncer: l, heiress: l, seer: l }, best: {}, daily: {} })); } }, +(opt.level || 0));
await page.goto(pathToFileURL('index.html').href + '?seed=' + seed + (opt.speed ? '&speed=' + opt.speed : ''));
await page.waitForTimeout(300); await shot('title');
const t0 = Date.now();
await page.keyboard.press('Enter');
if (!fresh) { await page.waitForTimeout(200); await page.keyboard.press(String(heroes.indexOf(opt.hero || 'sharp') + 1)); await page.waitForTimeout(200); await shot('heroes'); await page.keyboard.press(opt.daily ? 'd' : 'Enter'); }
await page.waitForTimeout(500); await shot('intro'); await idle();
const press = async (key, sel) => (opt.keys || !sel ? page.keyboard.press(key) : page.click(sel, { timeout: 3000 }));
for (let step = 0; step < 2500; step++) {
  const r = await state();
  if (r.screen === 'won' || r.screen === 'lost') break;
  if (r.screen === 'fight') {
    const c = r.combat;
    if (c.turn === 1 && c.before === 0 && !c.bet) await shot('fight-' + c.enemies.map(e => e.kind).join('+'));
    if (await page.evaluate(() => !document.querySelector('#tip').hidden)) { await shot('tip', 14); const ok = await page.$('[data-ok]'); if (ok) { await press(' ', '[data-ok]'); await page.waitForTimeout(80); continue; } }
    if (c.enemies.filter(e => e.hp > 0).length > 1) await shot('crowd' + c.enemies.filter(e => e.hp > 0).length, 1);
    if (c.hand.length > 6) await shot('bighand', 2);
    const a = (opt.reckless && !c.bet && c.hand.findIndex(k => k.id === 'sleeve') >= 0 ? [{ type: 'play', hand: c.hand.findIndex(k => k.id === 'sleeve') }] : planTurn({ ...r, events: null }))[0] || { type: 'end' };
    if (a.type === 'end') await press('e', '#end');
    else if (a.type === 'bribe') await press('t', '#bribe');
    else if (a.type === 'play') {
      const uid = c.hand[a.hand].uid, q = `#hand .card[data-uid="${uid}"]`;
      await press(String(a.hand + 1), q);
      if (a.target) { // click a card, then a target
        await page.waitForTimeout(140); await shot('aim', 2);
        const alive = c.enemies.filter(e => e.hp > 0);
        if (opt.keys) { if (alive.length > 1) { for (let i = 0; i < alive.length; i++) { if (await page.$(`.foe.aim[data-id="${a.target}"]`)) break; await page.keyboard.press('Tab'); } await page.keyboard.press(String(a.hand + 1)); } else await page.keyboard.press(String(a.hand + 1)); }
        else await page.click(`.foe[data-id="${a.target}"] .body`, { timeout: 3000 });
      }
    } else if (a.type === 'bet') {
      await press('qwr'[a.offer], `[data-slip="${a.offer}"]`); await page.waitForTimeout(120); await shot('stake', 2);
      await press({ hp: 'q', chips: 'w', card: 'r' }[a.stake.kind], `[data-stake="${a.stake.kind}"]`);
      if (a.stake.kind === 'card') { await page.waitForTimeout(120); await shot('stakecard'); await press(String(a.stake.hand + 1), `#hand .card[data-uid="${c.hand[a.stake.hand].uid}"]`); }
    }
    await settle();
    const now = await state();
    if (now.screen === 'fight' && now.combat.bet) await shot('livebet', 2);
    if (JSON.stringify(now) === JSON.stringify(r)) { problems.push('no effect: ' + JSON.stringify(a)); await shot('noeffect', 3); break; }
  } else {
    await page.waitForTimeout(r.screen === 'map' ? 200 : 450); await shot(r.screen + (r.screen === 'map' ? r.zone + 1 : r.screen === 'event' ? '-' + r.offer + (r.result ? '-end' : '') : ''), 2);
    if (r.screen === 'map' && !taken.deck && r.deck.length > 14) { await page.keyboard.press('v'); await page.waitForTimeout(150); await shot('deck'); await page.keyboard.press('Escape'); }
    const a = menuAction(r), open = r.at ? (r.map[r.at.row][r.at.i].to) : r.map[0].map(n => n.i);
    if (a.type === 'go') await press(String(open.indexOf(a.stop) + 1), `[data-go="${a.stop}"]`);
    else if (a.type === 'arrived') await press('Enter', '#go');
    else if (a.type === 'card') await press(a.pick === null ? '0' : String(a.pick + 1), a.pick === null ? '#skip' : `.offer .card:nth-child(${a.pick + 1})`);
    else if (a.type === 'charm') await press(String(a.pick + 1), `.charmcard:nth-child(${a.pick + 1})`);
    else if (a.type === 'heal') await press('1', '.heal');
    else if (a.type === 'practice') await press('2', '.imp');
    else if (a.type === 'pick') { if (opt.keys) { await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); } else { await page.click('.mini:last-child'); await page.click('#yes'); } }
    else if (a.type === 'buy') { await press(String(a.item + 1), `[data-buy="${a.item}"]`); if (r.offer[a.item].kind === 'remove') { await page.waitForTimeout(200); await shot('remove'); await press('Enter', '#yes'); } }
    else if (a.type === 'done') await press('Enter', r.screen === 'shop' ? '#leave' : '#go');
    else if (a.type === 'choose') await press(String(a.pick + 1), `.opt:nth-child(${a.pick + 1})`);
    else if (a.type === 'toll') await press('1', '.paydebt');
    await page.waitForTimeout(600); await settle();
    if (JSON.stringify(await state()) === JSON.stringify(r)) { problems.push('menu stuck: ' + r.screen + JSON.stringify(a)); await shot('stuck'); break; }
  }
}
await page.waitForTimeout(900); await shot('end');
const r = await state();
console.log(seed, r.hero, r.screen, 'floor', r.zone + 1, 'fights', r.fights, 'turns', r.stats.turns, 'seconds', ((Date.now() - t0) / 1000).toFixed(0), 'problems', problems.length, problems.slice(0, 5));
await page.keyboard.press('Enter'); await page.waitForTimeout(400);
await shot('again'); await page.keyboard.press('Enter'); await page.waitForTimeout(400); console.log('play again ->', (await state()).screen);
await browser.close();
