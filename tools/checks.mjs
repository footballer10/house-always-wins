// Quick browser checks that are not full runs: blocked storage, refresh, daily, small window, overlays.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire('/opt/x.js')('playwright');
const url = pathToFileURL('index.html').href, b = await chromium.launch(), bad = [];
const ok = (name, v) => console.log(v ? 'ok  ' : 'FAIL', name);
const open = async (o = {}, init) => { const c = await b.newContext({ viewport: { width: 1280, height: 720 }, ...o }), p = await c.newPage(); p.on('pageerror', e => bad.push(e.message)); if (init) await p.addInitScript(init); await p.goto(url + '?speed=10'); await p.waitForTimeout(300); return p; };
const screen = p => p.evaluate(() => window.__haw.run && window.__haw.run.screen), idle = async p => { await p.waitForTimeout(100); await p.waitForFunction(() => !window.__haw.busy); };
const old = () => { if (!localStorage.getItem('haw.taught')) localStorage.setItem('haw.taught', '1'); };
let p = await open({}, () => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
await p.keyboard.press('Enter'); await idle(p); ok('blocked storage: lesson starts', await screen(p) === 'fight'); await p.keyboard.press('e'); await idle(p); ok('blocked storage: turn 2', (await p.evaluate(() => window.__haw.run.combat.turn)) === 2);
p = await open({}, old); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
await p.keyboard.press('2'); await p.waitForTimeout(100); ok('locked character refused', !(await p.$('[data-hero="bouncer"].on')) && (await p.textContent('#toast')).includes('unlock'));
await p.keyboard.press('d'); await p.waitForTimeout(400); const daily = await p.evaluate(() => window.__haw.run); ok('daily run starts', !!daily.daily && daily.screen === 'map');
await p.keyboard.press('1'); await idle(p); ok('map key starts a fight', await screen(p) === 'fight');
await p.keyboard.press('e'); await idle(p); const state = () => p.evaluate(() => JSON.stringify(window.__haw.run, (k, v) => (k === 'lastResult' ? undefined : v))), before = await state(); await p.reload(); await p.waitForTimeout(300); await p.screenshot({ path: 'shots/resume.png' });
await p.keyboard.press('Enter'); await idle(p); ok('refresh and continue', (await state()) === before);
for (const k of ['v', 'h']) { await p.keyboard.press(k); await p.waitForTimeout(100); const f = await p.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return r.top >= 0 && r.bottom <= 720; }); ok('overlay ' + k + ' fits', f); await p.screenshot({ path: `shots/overlay-${k}.png` }); await p.keyboard.press('Escape'); }
await p.keyboard.press('m'); ok('mute', (await p.evaluate(() => localStorage.getItem('haw.muted'))) === '1');
// a huge deck and many charms must still fit
await p.evaluate(() => { const r = window.__haw.run; for (let i = 0; i < 24; i++) r.deck.push({ uid: 9000 + i, id: ['fan', 'velvet', 'talks', 'smoke'][i % 4] }); r.charms.push('halo', 'loser', 'glove', 'flask', 'fuse', 'cuff', 'candle', 'crown', 'anvil', 'whistle'); });
await p.keyboard.press('v'); await p.waitForTimeout(150); await p.screenshot({ path: 'shots/bigdeck.png' }); ok('34 cards and 10 charms fit', await p.evaluate(() => { const r = document.querySelector('.sheet').getBoundingClientRect(); return r.top >= 0 && r.bottom <= 720; }));
p = await open({ viewport: { width: 1100, height: 600 } }, old); await p.keyboard.press('Enter'); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok('small window never scrolls', await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.querySelector('#stage').scrollTop === 0));
p = await open({}, () => localStorage.setItem('haw.run', '{"screen":"fight","combat":{}}')); ok('old save is ignored', !(await p.$('#resume')));
ok('no page errors ' + bad.join(' | '), !bad.length); await b.close();
