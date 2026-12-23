// One entry per card effect: how it runs, and how it reads on the card.
// Adding a card usually needs no code; adding a new kind of effect needs one entry here.
import { hitEnemy, gainShield, draw, addHeat, coolHeat, addChips, changeHp, heal, living, settleBet, reopenBets, emit, hitValue, bonusValue, addGrudge, fetch } from './combat.js';
import { CFG } from './config.js';
import { CARDS } from './cards/index.js';

const each = (r, f, target) => (f.all ? living(r) : target && target.hp > 0 ? [target] : living(r).slice(0, 1));
const bonusText = b => !b ? '' : {
  bet: ` Bet live: +${b.n}.`,
  won: ` Last bet won: +${b.n}.`,
  streak: ` +${b.n} per bet won this fight.`,
  played: ` +${b.n} per card already played this turn.`,
  tricks: ` +${b.n} per Trick played this turn.`,
  first: ` First card this turn: +${b.n}.`,
  empty: ` No energy left: +${b.n}.`,
  low: ` Enemy under half Health: +${b.n}.`,
  heat: ` +${b.n} per Heat.`,
  grudge: ` +${b.n} per Grudge.`,
  omens: ` +${b.n} per omen waiting.`,
  hurt: ` +${b.n} per ${b.per} Health you are missing.`,
  chips: ` +${b.n} per ${b.per} chips you hold.`,
  shield: ` +${b.n} per ${b.per} Shield you have.`,
}[b.kind];
const cards = n => (n === 1 ? 'a card' : `${n} cards`);
const say = (r, t, x) => emit(r, { t, ...x });

export const EFFECTS = {
  hit: {
    run: (r, f, target) => { for (let i = 0; i < (f.times || 1); i++) for (const e of each(r, f, target)) { const n = hitValue(r, f, e); r.combat.hits++; hitEnemy(r, e, n); } },
    text: (f, v) => `Deal ${v} damage${f.times ? ` ${f.times} times` : ''}${f.all ? ' to all' : ''}.${bonusText(f.bonus)}`,
  },
  vent: {
    run: (r, f, target) => {
      const n = f.n * r.combat.grudge; r.combat.grudge = 0; say(r, 'grudge', { now: 0 });
      if (n) for (const e of each(r, f, target)) hitEnemy(r, e, n + r.combat.nerve - r.combat.rattled);
    },
    text: f => `Spend all Grudge: ${f.n} damage${f.all ? ' to all' : ''} for each.`,
  },
  shield: { run: (r, f) => gainShield(r, f.n + bonusValue(r, f.bonus)), text: (f, v) => `Gain ${v} Shield.${bonusText(f.bonus)}` },
  draw: { run: (r, f) => draw(r, f.n), text: f => `Draw ${cards(f.n)}.` },
  fetch: { run: (r, f) => fetch(r, f.suit, f.n), text: f => `Draw ${f.n} ${{ blade: 'Blades', shield: 'Shields', coin: 'Coins', trick: 'Tricks' }[f.suit]} from your deck.` },
  energy: { run: (r, f) => { r.combat.energy += f.n; say(r, 'energy', { now: r.combat.energy, n: f.n }); }, text: f => `Gain ${f.n} energy.` },
  chips: { run: (r, f) => addChips(r, f.n + bonusValue(r, f.bonus)), text: (f, v) => `Gain ${v} chips.${bonusText(f.bonus)}` },
  income: { run: (r, f) => { r.combat.income += f.n; say(r, 'buff', { income: r.combat.income }); }, text: f => `Gain ${f.n} chips every turn.` },
  mark: {
    run: (r, f, target) => { for (const e of each(r, f, target)) { e.mark += f.n; say(r, 'mark', { id: e.id, now: e.mark, n: f.n }); } },
    text: f => (f.all ? `Mark every enemy ${f.n}: your hits deal +${f.n}.` : `Mark ${f.n}: your hits on it deal +${f.n}.`),
  },
  shake: {
    run: (r, f, target) => { for (const e of each(r, f, target)) { e.shaken += f.n; say(r, 'shake', { id: e.id, now: e.shaken, n: f.n }); } },
    text: f => (f.all ? `Every enemy's hits deal ${f.n} less this turn.` : `Its hits deal ${f.n} less this turn.`),
  },
  sap: {
    run: (r, f, target) => { for (const e of each(r, f, target)) { e.power -= f.n; say(r, 'power', { id: e.id, now: e.power, n: -f.n }); } },
    text: f => `Its hits deal ${f.n} less for the whole fight.`,
  },
  nerve: { run: (r, f) => { r.combat.nerve += f.n; say(r, 'nerve', { now: r.combat.nerve, n: f.n }); }, text: f => `Your hits deal +${f.n} for this fight.` },
  aura: { run: (r, f) => { r.combat.aura += f.n; say(r, 'aura', { now: r.combat.aura }); gainShield(r, f.n); }, text: f => `Gain ${f.n} Shield now and every turn.` },
  spikes: { run: (r, f) => { r.combat.spikes += f.n; say(r, 'buff', { spikes: r.combat.spikes }); }, text: f => `Until your next turn, anyone who hits you takes ${f.n}.` },
  keepshield: { run: r => { r.combat.holdShield = true; say(r, 'buff', { holdShield: true }); }, text: () => 'You keep unused Shield next turn.' },
  grudge: { run: (r, f) => addGrudge(r, f.n), text: f => `Gain ${f.n} Grudge.` },
  grudgeaura: { run: (r, f) => { r.combat.grudgeAura += f.n; }, text: f => `Gain ${f.n} Grudge every turn.` },
  double: { run: r => addGrudge(r, r.combat.grudge), text: () => 'Double your Grudge.' },
  heal: { run: (r, f) => heal(r, f.n + bonusValue(r, f.bonus)), text: (f, v) => `Heal ${v}.${bonusText(f.bonus)}` },
  bleed: { run: (r, f) => { const n = Math.min(r.hp - 1, f.n); if (n > 0) { changeHp(r, -n, 'self'); addGrudge(r, r.hero === 'bouncer' ? 1 : 0); } }, text: f => `Lose ${f.n} Health.` },
  cool: { run: (r, f) => coolHeat(r, f.n), text: f => `Cool ${f.n} Heat.` },
  burnheat: { run: (r, f) => { const n = r.heat * f.n; coolHeat(r, r.heat); if (n) for (const e of living(r)) hitEnemy(r, e, n + r.combat.nerve - r.combat.rattled); }, text: f => `Lose all Heat. Deal ${f.n} damage to every enemy for each.` },
  raise: {
    needsBet: true,
    run: (r, f) => { const b = r.combat.bet; if (b) { b.mult = Math.min(CFG.maxMult, b.mult + f.n); say(r, 'raise', { mult: b.mult }); } },
    text: f => `Your live bet pays x${f.n} more.`,
  },
  insure: { run: r => { const b = r.combat.bet; if (b) { b.insured = true; say(r, 'insure'); } }, text: () => 'If your live bet loses, you keep the stake.' },
  fix: { needsBet: true, run: r => { if (r.combat.bet) settleBet(r, 'won'); }, text: () => 'Win your live bet right now.' },
  fold: { needsBet: true, run: r => { if (r.combat.bet) settleBet(r, 'push'); }, text: () => 'Call off your live bet and take the stake back.' },
  reopen: { needsNoBet: true, run: r => reopenBets(r), text: () => 'Place another bet this turn.' },
  twice: { run: r => { r.combat.echo++; say(r, 'echo', { now: r.combat.echo }); }, text: () => 'Your next card plays twice. Not once-a-fight cards.' },
  free: { run: r => { r.combat.freeNext++; say(r, 'buff', { freeNext: r.combat.freeNext }); }, text: () => 'The next card you play this turn costs no energy.' },
  polish: { run: r => { for (const k of r.combat.hand) if (CARDS[k.id].up) k.up = true; say(r, 'polish'); }, text: () => 'Improve every card in your hand for this fight.' },
  token: {
    run: (r, f) => { for (let i = 0; i < f.n && r.combat.hand.length < 9; i++) { const k = { uid: r.nextUid++, id: f.id }; r.combat.hand.push(k); say(r, 'gain', { card: { ...k } }); } },
    text: f => `Add ${f.n} Loose Knives to your hand. They cost 0 and deal 5.`,
  },
  omen: {
    run: (r, f) => { r.combat.omens.push(f.fx); say(r, 'omen', { n: r.combat.omens.length }); },
    text: f => `<em>Next turn:</em> ${f.fx.map(g => EFFECTS[g.op].text(g, g.n)).join(' ')}`,
  },
  hasten: {
    run: r => { const list = r.combat.omens.splice(0); say(r, 'omen', { n: 0 }); for (const fx of list) for (const g of fx) EFFECTS[g.op].run(r, g, null); },
    text: () => 'Every omen waiting for next turn happens now.',
  },
  keepsake: { run: () => {}, text: () => 'Stays in your hand if unused.' },
  heat: { run: (r, f) => addHeat(r, f.n), text: f => `Gain ${f.n} Heat.` },
};
