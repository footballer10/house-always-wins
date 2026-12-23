// Tries each seed again and again with different choices until it is won once.
// node tools/winnable.js [seeds] [tries]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { newRun } from '../src/rules/run.js';
import { playRun } from '../src/rules/bot.js';
import { next } from '../src/rules/rng.js';
const [seeds = 100, tries = 14] = process.argv.slice(2).map(Number);
if (isMainThread) {
  const n = os.cpus().length, need = [];
  await Promise.all([...Array(n)].map((_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { i, n, seeds, tries }, argv: process.argv.slice(2) }); w.on('message', m => need.push(m)); w.on('error', no); w.on('exit', ok); })));
  const lost = need.filter(x => !x.t);
  console.log(`${need.length - lost.length} of ${need.length} seeds won; hardest needed ${Math.max(...need.map(x => x.t))} tries; not won: ${lost.map(x => x.k).join() || 'none'}`);
} else for (let k = workerData.i; k < workerData.seeds; k += workerData.n) {
  let t = 0;
  for (let a = 1; a <= workerData.tries && !t; a++) { const d = { rng: { x: k * 991 + a * 77 } }; if (playRun(newRun('w' + k, { hero: ['sharp', 'bouncer', 'heiress', 'seer'][k % 4] }), { width: 24, randomPicks: a % 2 === 0 }, () => next(d, 'x')).screen === 'won') t = a; }
  parentPort.postMessage({ k, t });
}
