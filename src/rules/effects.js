// One entry per card effect: how it runs, and how it reads on the card.
// Adding a card usually needs no code; adding a new kind of effect needs one entry here.
import { hitEnemy, gainShield, draw, addHeat, coolHeat, addChips, living, settleBet, emit, hitValue, bonusValue } from './combat.js';

const each = (r, f, target) => (f.all ? living(r) : target && target.hp > 0 ? [target] : living(r).slice(0, 1));
const bonusText = (b, what) => !b ? '' : {
  bet: ` Bet live: +${b.n}.`,
  won: ` Last bet won: +${b.n}.`,
  played: ` +${b.n} per card already played this turn.`,
  heat: ` +${b.n} per Heat.`,
  chips: ` +1 per ${b.per} chips you hold.`,
  shield: ` +1 per ${b.per} Shield you have.`,
}[b.kind];
const cards = n => (n === 1 ? 'a card' : `${n} cards`);

export const EFFECTS = {
  hit: {
    run: (r, f, target) => {
      for (let i = 0; i < (f.times || 1); i++) for (const e of each(r, f, target)) hitEnemy(r, e, hitValue(r, f));
    },
    text: (f, v) => `Deal ${v} damage${f.times ? ` ${f.times} times` : ''}${f.all ? ' to every enemy' : ''}.${bonusText(f.bonus)}`,
  },
  shield: {
    run: (r, f) => gainShield(r, f.n + bonusValue(r, f.bonus)),
    text: (f, v) => `Gain ${v} Shield.${bonusText(f.bonus)}`,
  },
  draw: { run: (r, f) => draw(r, f.n), text: f => `Draw ${cards(f.n)}.` },
  energy: { run: (r, f) => { r.combat.energy += f.n; emit(r, { t: 'energy', now: r.combat.energy, n: f.n }); }, text: f => `Gain ${f.n} energy.` },
  chips: { run: (r, f) => addChips(r, f.n), text: f => `Gain ${f.n} chips.` },
  mark: {
    run: (r, f, target) => { for (const e of each(r, f, target)) { e.mark += f.n; emit(r, { t: 'mark', id: e.id, now: e.mark, n: f.n }); } },
    text: f => `Mark ${f.n}: your hits on it deal +${f.n}.`,
  },
  shake: {
    run: (r, f, target) => { for (const e of each(r, f, target)) { e.shaken += f.n; emit(r, { t: 'shake', id: e.id, now: e.shaken, n: f.n }); } },
    text: f => (f.all ? `Every enemy's hits deal ${f.n} less this turn.` : `Its hits deal ${f.n} less this turn.`),
  },
  nerve: { run: (r, f) => { r.combat.nerve += f.n; emit(r, { t: 'nerve', now: r.combat.nerve, n: f.n }); }, text: f => `Your hits deal +${f.n} for this fight.` },
  aura: { run: (r, f) => { r.combat.aura += f.n; emit(r, { t: 'aura', now: r.combat.aura }); gainShield(r, f.n); }, text: f => `Gain ${f.n} Shield now and every turn this fight.` },
  cool: { run: (r, f) => coolHeat(r, f.n), text: f => `Cool ${f.n} Heat.` },
  raise: {
    needsBet: true,
    run: (r, f) => { const b = r.combat.bet; if (b) { b.mult += f.n; emit(r, { t: 'raise', mult: b.mult }); } },
    text: f => `Your live bet pays x${f.n} more.`,
  },
  insure: { run: r => { const b = r.combat.bet; if (b) { b.insured = true; emit(r, { t: 'insure' }); } }, text: () => 'If your live bet loses, you keep the stake.' },
  fix: { needsBet: true, run: r => { if (r.combat.bet) settleBet(r, 'won'); }, text: () => 'Win your live bet right now.' },
  twice: { run: r => { r.combat.echo++; emit(r, { t: 'echo', now: r.combat.echo }); }, text: () => 'The next card you play this turn plays twice.' },
};
