// node tools/sim.js [runs] [--noBets] [--noTricks] [--randomPicks] [--width=N]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { newRun } from '../src/rules/run.js';
import { playRun } from '../src/rules/bot.js';
import { next } from '../src/rules/rng.js';
import { FIGHTS } from '../src/rules/enemies.js';
import { POOL, SUITS, spec } from '../src/rules/cards.js';
import { CHARMS } from '../src/rules/charms.js';

const flags = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ? (isNaN(v) ? v : +v) : true]; }));
const runs = +(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 400);

if (isMainThread) {
  const n = os.cpus().length, all = [];
  await Promise.all([...Array(n)].map((_, i) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { i, n, runs, flags } });
    w.on('message', m => all.push(m)); w.on('error', no); w.on('exit', ok);
  })));
  report(all);
} else {
  const { i, n, runs, flags } = workerData;
  for (let k = i; k < runs; k += n) {
    const r = newRun((flags.seed || 0) + 'sim' + k);
    const dice = { rng: { x: k * 7717 } };
    const fights = []; let last = { hp: r.hp, turns: 0 };
    const bets = {}, stakes = {}; let bribes = 0;
    r.audit = (b, res) => { const k = `${b.type}x${b.mult >= 3 ? '3+' : 2}`; (bets[k] ||= [0, 0])[res === 'won' ? 0 : 1]++; (stakes[b.stake.kind] ||= [0, 0])[res === 'won' ? 0 : 1]++; };
    playRun(r, flags, () => next(dice, 'x'), (a, s) => {
      if (a === 'fight') {
        fights.push({ turns: s.combat.turn, lost: last.hp - s.hp, hp: s.hp, guard: s.combat.guardCame, boss: s.combat.bossCame, over: s.combat.over, chips: s.chips, heat: s.heat });
        last = { hp: Math.min(s.maxHp, s.hp + 4) };
      } else if (a.type === 'bribe') bribes++;
    });
    parentPort.postMessage({ won: r.screen === 'won', deck: r.deck.map(c => c.id), charms: r.charms, fights, stats: r.stats, bribes, bets, stakes });
  }
}
function report(all) {
  const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '-') + '%', avg = l => l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : '-';
  const wins = all.filter(a => a.won).length;
  console.log(`runs ${all.length}  WIN ${pct(wins, all.length)}  turns/run ${avg(all.filter(a => a.won).map(a => a.stats.turns))}  bets/turn ${(all.reduce((s, a) => s + a.stats.bets, 0) / all.reduce((s, a) => s + a.stats.turns, 0)).toFixed(2)}  bets won ${pct(all.reduce((s, a) => s + a.stats.betsWon, 0), all.reduce((s, a) => s + a.stats.bets, 0))}  tricks/turn ${(all.reduce((s, a) => s + a.stats.tricks, 0) / all.reduce((s, a) => s + a.stats.turns, 0)).toFixed(2)}  top heat ${avg(all.map(a => a.stats.topHeat))} bribes/run ${avg(all.map(a => a.bribes))}`);
  FIGHTS.forEach((f, i) => {
    const l = all.map(a => a.fights[i]).filter(Boolean);
    console.log(`${f.id.padEnd(7)} reached ${String(l.length).padStart(5)}  died ${pct(l.filter(x => x.over === 'lost').length, l.length).padStart(6)}  turns ${avg(l.map(x => x.turns))} (max ${Math.max(0, ...l.map(x => x.turns))})  hp lost ${avg(l.map(x => x.lost))}  hp left ${avg(l.map(x => x.hp))}  chips ${avg(l.map(x => x.chips))} heat ${avg(l.map(x => x.heat))}  guard ${pct(l.filter(x => x.guard).length, l.length)}  pitboss ${pct(l.filter(x => x.boss).length, l.length)}`);
  });
  for (const key of ['bets', 'stakes']) {
    const sum = {};
    for (const a of all) for (const [k, [w, l]] of Object.entries(a[key])) { (sum[k] ||= [0, 0])[0] += w; sum[k][1] += l; }
    console.log(key + ' (placed, won):', Object.entries(sum).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).map(([k, [w, l]]) => `${k} ${w + l} ${pct(w, w + l)}`).join(' | '));
  }
  // only decks that reached the boss: otherwise "has card" just means "lived longer"
  const late = all.filter(a => a.fights.length === FIGHTS.length), base = late.filter(a => a.won).length / late.length;
  const table = (ids, get) => ids.map(id => { const w = late.filter(a => get(a).includes(id)); return [id, w.length, w.filter(a => a.won).length / (w.length || 1) - base]; }).sort((a, b) => b[2] - a[2]).map(([id, n, d]) => `${id}(${n}) ${(100 * d).toFixed(0)}`).join('  ');
  console.log(`boss win ${(100 * base).toFixed(0)}%; change in boss win rate when owned:\n`, table(POOL, a => a.deck), '\n', table(Object.keys(CHARMS), a => a.charms));
}
