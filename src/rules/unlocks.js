// What carries over between runs. Plain data in, plain data out: the screens do the saving.
import { CARDS } from './cards/index.js';
import { CHARMS } from './charms.js';
import { HEROES } from './heroes.js';
import { score } from './run.js';
import { hashSeed } from './rng.js';

export const MAX_LEVEL = 5;
/** Points from every run add up. Each step puts more in the pool. */
export const STEPS = [
  { at: 80, cards: ['momentum', 'ricochet'], charm: 'dentures' },
  { at: 220, cards: ['reopen', 'peek'], charm: 'mirrorshard' },
  { at: 420, cards: ['mirror', 'fortress'], charm: 'fuse' },
  { at: 700, cards: ['guillotine', 'investment'], charm: 'cuff' },
  { at: 1050, cards: ['jackpotc', 'unplug'], charm: 'wishbone' },
  { at: 1500, cards: ['grand', 'exit'], charm: 'teacup' },
];
export const HERO_NEEDS = {
  bouncer: { text: 'Finish a run, win or lose', ok: m => m.runs >= 1 },
  heiress: { text: 'Beat the Queen of Spades', ok: m => m.bosses >= 1 },
  seer: { text: 'Beat the Grand Maestro', ok: m => m.bosses >= 2 },
};
export const freshMeta = () => ({ runs: 0, wins: 0, points: 0, bosses: 0, levels: {}, best: {}, daily: {} });
export const heroOpen = (m, hero) => !HERO_NEEDS[hero] || HERO_NEEDS[hero].ok(m);
export const lockedIds = m => STEPS.filter(s => m.points < s.at).flatMap(s => [...s.cards, s.charm]);
export const nextStep = m => STEPS.find(s => m.points < s.at) || null;
export const levelOpen = (m, hero) => Math.min(MAX_LEVEL, m.levels[hero] || 0);
/** Record a finished run. Returns the new record and the list of news to show. */
export function finishRun(old, r) {
  const m = structuredClone({ ...freshMeta(), ...old }), pts = score(r), news = [];
  m.runs++; m.points += pts; m.bosses = Math.max(m.bosses, r.stats.bosses);
  if (r.screen === 'won') {
    m.wins++;
    if (!r.daily && r.level >= (m.levels[r.hero] || 0) && r.level < MAX_LEVEL) { m.levels[r.hero] = r.level + 1; news.push(`${HEROES[r.hero].name} can now play at Stakes ${r.level + 1}`); }
  }
  m.best[r.hero] = Math.max(m.best[r.hero] || 0, pts);
  if (r.daily) m.daily[r.daily] = Math.max(m.daily[r.daily] || 0, pts);
  const came = Object.keys(HERO_NEEDS).filter(h => !heroOpen({ ...freshMeta(), ...old }, h) && heroOpen(m, h)).map(h => HEROES[h].name);
  if (came.length) news.push(`New character${came.length > 1 ? 's' : ''}: ${came.join(', ').replace(/, ([^,]*)$/, ' and $1')}`);
  for (const s of STEPS) if (((old && old.points) || 0) < s.at && m.points >= s.at) news.push(`New finds: ${s.cards.map(c => CARDS[c].name).join(', ')} and ${CHARMS[s.charm].name}`);
  return { meta: m, points: pts, news };
}
/** The same run for everyone on the same date. */
export function dailyRun(date) {
  const heroes = Object.keys(HEROES);
  return { seed: 'daily ' + date, hero: heroes[hashSeed('who ' + date) % heroes.length], daily: date };
}
