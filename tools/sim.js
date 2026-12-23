// node tools/sim.js [runs] [--hero=sharp] [--noBets] [--noTricks] [--randomPicks] [--width=N] [--level=N] [--only=suit] [--cards]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { newRun } from '../src/rules/run.js';
import { playRun } from '../src/rules/bot.js';
import { next } from '../src/rules/rng.js';
import { poolFor } from '../src/rules/cards/index.js';
import { CHARMS } from '../src/rules/charms.js';

if (isMainThread) {
  const args = process.argv.slice(2), flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ? (isNaN(v) ? v : +v) : true]; }));
  const runs = +(args.find(a => /^\d+$/.test(a)) || 200), heroes = (flags.hero || 'sharp').split(','), n = os.cpus().length, all = [];
  await Promise.all([...Array(n)].map((_, i) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { i, n, runs, heroes, flags } });
    w.on('message', m => all.push(m)); w.on('error', no); w.on('exit', ok);
  })));
  for (const h of heroes) report(h, all.filter(a => a.hero === h), flags);
} else {
  const { i, n, runs, heroes, flags } = workerData;
  for (let k = i; k < runs; k += n) for (const hero of heroes) {
    const r = newRun((flags.seed || 0) + 'sim' + k, { hero, level: flags.level || 0 }), dice = { rng: { x: k * 7717 } };
    const fights = [], bets = {}, stakes = {};
    r.audit = (b, res) => { for (const [o, key] of [[bets, `${b.type}${b.mult >= 3 ? '+' : ''}`], [stakes, b.stake.kind]]) (o[key] ||= [0, 0])[res === 'won' ? 0 : 1]++; };
    playRun(r, { width: 6, ...flags }, () => next(dice, 'x'), (a, s) => { if (a === 'fight') fights.push({ z: s.zone, kind: s.enc.kind, who: s.enc.enemies[0], turns: s.combat.turn, lost: s.combat.hpIn - s.hp, over: s.combat.over, guard: s.combat.guardCame }); });
    parentPort.postMessage({ hero, won: r.screen === 'won', deck: [...new Set(r.deck.map(c => c.id))], size: r.deck.length, charms: r.charms, fights, stats: r.stats, bets, stakes, zone: r.zone, chips: r.chips });
  }
}
function report(hero, all, flags) {
  const pct = (a, b) => (b ? Math.round(100 * a / b) : 0) + '%', avg = l => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : '-'), sum = f => all.reduce((s, a) => s + f(a), 0);
  console.log(`\n${hero}: ${all.length} runs  WIN ${pct(all.filter(a => a.won).length, all.length)}  floors cleared ${[1, 2].map(z => pct(all.filter(a => a.zone >= z).length, all.length)).join(' ')}  turns/win ${avg(all.filter(a => a.won).map(a => a.stats.turns))} fights/win ${avg(all.filter(a => a.won).map(a => a.fights.length))} deck ${avg(all.map(a => a.size))} charms ${avg(all.map(a => a.charms.length))} chips ${avg(all.map(a => a.chips))} | bets/turn ${(sum(a => a.stats.bets) / sum(a => a.stats.turns)).toFixed(2)} won ${pct(sum(a => a.stats.betsWon), sum(a => a.stats.bets))} tricks/turn ${(sum(a => a.stats.tricks) / sum(a => a.stats.turns)).toFixed(2)} heat ${avg(all.map(a => a.stats.topHeat))}`);
  const by = {}; for (const a of all) for (const f of a.fights) (by[`${f.z}${f.kind === 'fight' ? '' : f.kind[0].toUpperCase()} ${f.who}`] ||= []).push(f);
  if (!flags.brief) console.log(Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([k, l]) => `${k}: n${l.length} died ${pct(l.filter(f => f.over === 'lost').length, l.length)} T${avg(l.map(f => f.turns))} hp-${avg(l.map(f => f.lost))} g${pct(l.filter(f => f.guard).length, l.length)}`).join('\n'));
  for (const key of ['bets', 'stakes']) { const t = {}; for (const a of all) for (const [k, [w, l]] of Object.entries(a[key])) { (t[k] ||= [0, 0])[0] += w; t[k][1] += l; } if (!flags.brief) console.log(key, Object.entries(t).map(([k, [w, l]]) => `${k} ${w + l} ${pct(w, w + l)}`).join(' | ')); }
  // compare only runs that got past floor 1, so "has card" does not just mean "lived longer"
  const late = all.filter(a => a.zone >= 1), base = late.filter(a => a.won).length / (late.length || 1);
  const table = (ids, get) => ids.map(id => { const w = late.filter(a => get(a).includes(id)); return [id, w.length, w.filter(a => a.won).length / (w.length || 1) - base]; }).filter(x => x[1] > 3).sort((a, b) => b[2] - a[2]).map(([id, n, d]) => `${id}(${n}) ${(100 * d).toFixed(0)}`).join('  ');
  if (flags.cards) console.log('cards', table(poolFor(hero), a => a.deck), '\ncharms', table(Object.keys(CHARMS), a => a.charms));
}
