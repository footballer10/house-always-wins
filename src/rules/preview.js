// What would this card do right now? Plays it on a copy of the fight and adds up what happened,
// so the numbers on a card always agree with the rules, whatever charms and buffs are in play.
import { spec } from './cards/index.js';
import { act, cloneRun } from './run.js';
import { living, hitValue, whyNot, costOf } from './combat.js';

function trial(r, uid, target) {
  const c = cloneRun({ ...r, events: [], map: null, deck: null, audit: undefined }), i = c.combat.hand.findIndex(k => k.uid === uid), card = c.combat.hand[i];
  if (whyNot(c, card)) { // not playable yet: show what it would do if you could pay for it
    c.combat.energy = Math.max(c.combat.energy, costOf(c, card)); c.chips = Math.max(c.chips, spec(card).pay || 0);
  }
  if (!act(c, { type: 'play', hand: i, target })) return [];
  const end = c.events.findIndex(e => e.t === 'betWon'); // a bet's own payout is not the card's doing
  return end < 0 ? c.events : c.events.slice(0, end);
}
/**
 * { foes: { id: { n, lands, ko } }, shield, fx: [number shown for each effect], later }
 * n is the full damage; lands is the Health it really takes off, after Shield and boss limits.
 */
export function preview(r, uid) {
  const card = r.combat.hand.find(k => k.uid === uid), s = spec(card), out = { foes: {}, shield: 0, fx: [], later: 0 };
  if (s.junk) return out;
  const foes = living(r);
  foes.forEach((e, k) => {
    const events = trial(r, uid, e.id), mine = events.filter(x => x.t === 'hit' && x.id === e.id);
    if (mine.length) out.foes[e.id] = { n: mine.reduce((n, x) => n + x.n, 0), lands: e.hp - mine.at(-1).hp, ko: mine.at(-1).hp <= 0 };
    if (k) return;
    out.shield = events.reduce((n, x) => n + (x.t === 'shield' ? x.n : 0), 0);
    let at = -1, again = false;
    for (const x of events) {
      if (x.t === 'again') again = true;
      if (x.t === 'fx') at = x.i;
      if (at < 0 || again) continue;
      // with several hits the last one counts: a first-hit bonus belongs in the total only
      if (x.t === 'hit' && x.id === e.id && s.fx[at].op === 'hit') out.fx[at] = x.n - (foes.length > 1 ? e.mark : 0);
      if (x.t === 'shield' && s.fx[at].op === 'shield') out.fx[at] ??= x.n;
      if (x.t === 'chips' && s.fx[at].op === 'chips') out.fx[at] ??= x.n;
    }
  });
  for (const f of s.fx) if (f.op === 'omen') for (const g of f.fx) if (g.op === 'hit') out.later += (hitValue(r, g, foes[0]) + r.combat.rattled + (foes[0]?.mark || 0)) * (g.times || 1) * (card.plays || 1);
  return out;
}
