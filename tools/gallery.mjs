// Contact sheets of every drawing: node tools/gallery.mjs <outDir>
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire('/opt/x.js')('playwright');
const out = process.argv[2] || 'shots'; mkdirSync(out, { recursive: true });
const js = (await build({ stdin: { contents: `import * as a from './src/ui/art.js'; import {cardHtml} from './src/ui/text.js'; import {ENEMIES} from './src/rules/enemies.js'; import {ALL_CARDS} from './src/rules/cards/index.js'; import {CHARMS} from './src/rules/charms.js'; import {EVENTS} from './src/rules/events.js'; import {HEROES} from './src/rules/heroes.js'; window.G={...a,cardHtml,ENEMIES,ALL_CARDS,CHARMS,EVENTS,HEROES};`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const css = readFileSync('index.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1480, height: 900 } });
p.on('pageerror', e => console.log(e.message));
await p.setContent(`<style>${css} body{overflow:visible;height:auto!important;background:#54152f} .g{display:flex;flex-wrap:wrap;gap:16px;padding:16px} .g>div{position:relative;text-align:center}</style><body></body>`);
await p.addScriptTag({ content: js });
const sheet = async (name, code) => { await p.evaluate(code); await p.waitForTimeout(200); const bad = await p.evaluate(() => [...document.querySelectorAll('.words')].filter(w => w.querySelector('span')?.offsetHeight > w.clientHeight).map(w => w.closest('.card').querySelector('.name').textContent + ' ' + w.querySelector('span').offsetHeight).concat([...document.querySelectorAll('.name')].filter(n => n.scrollWidth > n.clientWidth).map(n => 'NAME ' + n.textContent))); if (bad.length) console.log(name, 'text too long:', bad.join(' | ')); await p.screenshot({ path: `${out}/g-${name}.png`, fullPage: true }); };
await sheet('foes', `document.body.innerHTML='<div class="g">'+Object.keys(G.ENEMIES).flatMap(k=>G.ENEMIES[k].loop2?[[k,0],[k,1]]:[[k,0]]).map(([k,f])=>'<div style="width:190px">'+G.enemyArt(k,{flipped:f}).replace('<svg','<svg width=180 height=180')+k+'</div>').join('')+'</div>'`);
await sheet('bits', `document.body.innerHTML='<div class="g">'+Object.keys(G.HEROES).map(k=>'<div style="width:150px">'+G.heroArt(k)+k+'</div>').join('')+Object.keys(G.CHARMS).map(k=>'<div style="width:100px;font-size:12px">'+G.charmArt(k).replace('<svg','<svg style="width:80px;height:80px"')+k+'</div>').join('')+Object.values(G.EVENTS).map(e=>'<div style="width:120px">'+(e.art==='slot'?'':G.bigArt(e.art))+e.art+'</div>').join('')+'</div>'`);
for (const h of ['any', 'sharp', 'bouncer', 'heiress', 'seer']) for (const up of [false, true]) await sheet(h + (up ? '-up' : ''), `document.body.innerHTML='<div class="g">'+G.ALL_CARDS.filter(c=>c.hero==='${h}').map(c=>'<div>'+G.cardHtml({id:c.id,up:${up}},null)+'</div>').join('')+'</div>'`);
await b.close();
