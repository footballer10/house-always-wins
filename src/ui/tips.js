// Short teaching notes, each shown once, when the thing it explains is on screen.
// `until` clears a note when the player has done it; `ok` notes wait for a key.
const T = (id, when, at, side, text, extra = {}) => ({ id, when, at, side, text, ...extra });
export const TIPS = [
  T('intent', g => g.lesson && g.c.turn === 1, '.foe .intent', 'right', '<b>Its next move.</b> 8 damage. Enemies always show you exactly what is coming.', { ok: true }),
  T('blade', g => g.lesson && g.c.turn === 1, '#hand .card.blade', 'top', '<b>Blades attack.</b> Click one, then click the enemy. Or press its number twice.', { until: g => g.c.before > 0 }),
  T('shield', g => g.lesson && g.c.turn === 1 && g.c.before > 0 && g.c.energy > 0, '#hand .card.shield', 'top', '<b>Shields block</b> damage until your next turn. You have <b>3 energy</b> a turn, so spend it all.', { until: g => g.c.energy === 0 || g.c.turn > 1 }),
  T('end', g => g.lesson && g.c.turn === 1 && g.c.energy === 0, '#end', 'left', 'Out of energy. Press <b>E</b> to end your turn.', { until: g => g.c.turn > 1 }),
  T('bet', g => g.lesson && g.c.turn === 2 && g.c.betsOpen, '#bets .slip', 'right', '<b>Now bet on yourself.</b> Can this hand deal 15 damage? It can. Click the bet.', { until: g => g.slip !== null || !g.c.betsOpen }),
  T('stake', g => g.lesson && g.c.turn === 2 && g.slip !== null, '#bets .stakes', 'right', '<b>Pick what to risk.</b> Each stake wins you something different.', { until: g => g.slip === null }),
  T('trick', g => g.lesson && g.c.turn === 2 && g.c.bet, '#hand .card.trick', 'top', '<b>Tricks are cheats:</b> your strongest cards, but each one raises Heat. Cheat your way to 15.', { until: g => !g.c.bet || g.c.turn > 2 }),
  T('heat', g => g.taught && g.r.heat > 0 && g.r.stats.tricks > 0 && !g.c.bet, '#heat .tube', 'left', '<b>Heat.</b> More of it makes bets pay better, and brings trouble. A turn without Tricks cools it by 2.', { ok: true }),
  T('three', g => g.taught && g.c.betsOpen && g.c.offers.length > 1 && g.r.stats.bets > 0, '#bets .slip', 'right', '<b>New bets every turn.</b> Read your hand, then bet first: they close when you play a card.', { until: g => !g.c.betsOpen }),
  T('early', g => g.taught && g.c.betsOpen && g.c.offers.length > 1 && g.r.stats.bets === 0, '#bets .slip', 'right', '<b>Bet before you play.</b> Bets close as soon as you play a card.', { until: g => !g.c.betsOpen }),
  T('two', g => g.taught && g.c.enemies.filter(e => e.hp > 0).length > 1, '.foe', 'right', '<b>More than one enemy?</b> Click the one you want, or press Tab to switch, then the number again.', { ok: true }),
  T('bribe', g => g.taught && g.r.heat >= 3 && g.r.chips >= 10 && g.r.fights > 0, '#bribe', 'left', '<b>Too hot?</b> Chips can cool the room. One bribe a turn.', { ok: true }),
  T('called', g => g.taught && g.c.called, '.foe .trait', 'right', 'Each turn she calls a suit. Playing it feeds her Shield, so plan around it.', { ok: true }),
  T('grudge', g => g.r.hero === 'bouncer' && g.c.grudge > 0, '#me .buffs', 'right', '<b>Grudge.</b> You gain 1 for every hit you take or block. Cards like Payback spend it.', { ok: true }),
  T('credit', g => g.r.hero === 'heiress' && g.c.energy === 0 && g.r.chips >= 10, '#hand .card.ready', 'top', '<b>Good credit.</b> Out of energy? You can still play cards: 10 chips for each point you are missing.', { ok: true }),
  T('seer', g => g.r.hero === 'seer' && g.c.betsOpen && !g.c.before, '#bets .slip', 'right', '<b>Second sight.</b> You may play one card before you bet. Cards marked Next turn do their work when your next turn starts.', { ok: true }),
  T('iou', g => g.taught && g.c.hand.some(k => k.id === 'iou'), '#hand .card.junk', 'top', '<b>An IOU.</b> You lost a staked card, so this clogs your deck until the fight ends.', { ok: true }),
];
