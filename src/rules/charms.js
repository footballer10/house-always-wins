// Charms. `on` holds things that happen at a moment in a fight; `mod` changes a number.
// Both are called by the engine through fire() and mod() in combat.js.
import { gainShield, addChips, heal, draw, hitEnemy, living, addGrudge, emit } from './combat.js';
const low = r => r.hp <= r.maxHp / 2;
export const CHARMS = {
  matchbook: { name: 'Burnt Matchbook', text: 'At 3 Heat or more, every hit you land deals 2 extra damage.', short: 'Heat 3+: hits +2', mod: { hit: (r, v) => v + (r.heat >= 3 ? 2 : 0) } },
  glove: { name: 'Black Glove', text: 'The first Trick you play each turn raises no Heat.', short: '1st Trick: no Heat', mod: { heat: (r, v) => (r.combat.tricks === 1 ? 0 : v) } },
  twoheaded: { name: 'Two-Headed Coin', text: 'When you win a bet during your turn, you may place a second one right away.', short: 'Win a bet, bet again' },
  bloodring: { name: 'Bloodstone Ring', text: 'Winning a Health bet also heals 3 Health.', short: 'Health bets heal 3', on: { betWon: (r, b) => b.stake.kind === 'hp' && heal(r, 3) } },
  halo: { name: 'Tin Halo', text: 'End a turn without playing a Trick and you draw 2 extra cards next turn.', short: 'Clean turn: draw 2 more', on: { turnEnd: r => { if (!r.combat.tricks) r.combat.nextDraw += 2; } } },
  loser: { name: "Sore Loser's Pin", text: 'When you lose a bet, get 2 extra energy and 1 extra card next turn.', short: 'Lose a bet: +2 energy, +1 card', on: { betLost: r => { r.combat.nextEnergy += 2; r.combat.nextDraw++; } } },
  // ---- more to find
  thimble: { name: 'Steel Thimble', text: 'Start each fight with 10 Shield.', short: 'Start with 10 Shield', on: { fightStart: r => gainShield(r, 10) } },
  horseshoe: { name: 'Bent Horseshoe', text: 'Your first bet each fight pays x1 more.', short: '1st bet: x1 more', mod: { mult: (r, v) => v + (r.combat.betsPlaced === 0 ? 1 : 0) } },
  dentures: { name: 'Gold Tooth', text: 'Gain 3 chips whenever you knock out an enemy or win a bet.', short: 'KO or win: +3 chips', on: { ko: r => addChips(r, 3), betWon: r => addChips(r, 3) } },
  flask: { name: 'Hip Flask', text: 'Heal 5 at the end of every fight.', short: 'Heal 5 after fights', on: { fightEnd: r => heal(r, 5) } },
  knuckles: { name: 'Lead Dice', text: 'The first hit of your first Blade each turn deals 8 extra damage.', short: '1st Blade hit: +8', mod: { hit: (r, v) => v + (r.combat.now === 'blade' && !r.combat.hits && r.combat.bladesPlayed === 1 ? 8 : 0) } },
  feather: { name: 'Peacock Feather', text: 'Play all four suits in one turn and gain 1 energy and draw 2 cards.', short: '4 suits: +1 energy, draw 2', on: { played: r => { const c = r.combat; if (!c.rainbow && Object.keys(c.suits).length === 4) { c.rainbow = true; c.energy++; emit(r, { t: 'energy', now: c.energy, n: 1 }); draw(r, 2); } } } },
  candle: { name: 'Stubby Candle', text: 'While at half Health or less, your hits deal 4 extra damage.', short: 'Half Health: hits +4', mod: { hit: (r, v) => v + (low(r) ? 4 : 0) } },
  umbrella: { name: 'Cocktail Umbrella', text: 'Whenever you play a Shield card, gain 2 extra Shield.', short: 'Shield cards: +2', on: { played: (r, s) => s.suit === 'shield' && gainShield(r, 2) } },
  whistle: { name: 'Dog Whistle', text: 'Guards and the Pit Boss arrive with half their Health.', short: 'Guards arrive hurt', mod: { guardHp: (r, v) => Math.ceil(v / 2) } },
  abacus: { name: 'Pocket Abacus', text: 'Every third card you play in a turn gives 4 Shield.', short: 'Every 3rd card: 4 Shield', on: { played: r => (r.combat.before + 1) % 3 === 0 && gainShield(r, 4) } },
  ledgerleaf: { name: 'Torn Ledger Page', text: 'Chip bets pay half as much again.', short: 'Chip bets pay 50% more', mod: { chipPay: (r, v) => Math.round(v * 1.5) } },
  cuff: { name: 'Spring Cuff', text: 'A staked card you win back plays 1 extra time, unless it is once a fight.', short: 'Card bets: 1 extra play', mod: { cardPay: (r, v) => v + 1 } },
  mirrorshard: { name: 'Mirror Shard', text: 'Anyone who hits you takes 3 damage.', short: 'Hits on you cost 3', on: { hurt: (r, e) => hitEnemy(r, e, 3, true) } },
  receipt: { name: 'Old Receipt', text: 'Everything in shops costs a quarter less.', short: 'Shops: 25% off', mod: { price: (r, v) => Math.ceil(v * 0.75) } },
  metronome: { name: 'Broken Metronome', text: 'The house waits 3 turns longer before losing patience.', short: '3 more patient turns', mod: { patience: (r, v) => v + 3 } },
  fuse: { name: 'Short Fuse', text: 'Reaching 6 Heat hits every enemy for 15, once a fight.', short: 'At 6 Heat: hit all for 15', on: { guard: r => { for (const e of living(r)) hitEnemy(r, e, 15, true); } } },
  wishbone: { name: 'Wishbone', text: 'The first bet you lose each fight returns its stake.', short: '1st lost bet: stake back' },
  teacup: { name: 'Chipped Teacup', text: 'Draw 1 extra card every turn. Your turns start with 1 Heat.', short: '+1 card, +1 Heat a turn', on: { turnStart: r => { r.combat.pendingHeat = 1; } }, mod: { draw: (r, v) => v + 1 } },
  // ---- boss charms: big, with a catch
  crown: { name: 'The Paper Crown', boss: true, text: 'Gain 1 extra energy every turn. Bets pay x1 less, to a minimum of x1.', short: '+1 energy, bets pay less', mod: { energy: (r, v) => v + 1, mult: (r, v) => Math.max(1, v - 1) } },
  blackcard: { name: 'The Black Card', boss: true, text: 'Every bet pays x1 more. You cannot bribe.', short: 'Bets x1 more, no bribes', mod: { mult: (r, v) => v + 1 } },
  skeleton: { name: 'The Skeleton Key', boss: true, text: 'Draw 2 extra cards every turn. Rest stops no longer heal you.', short: '+2 cards, no resting', mod: { draw: (r, v) => v + 2 } },
  devil: { name: "The Devil's Lighter", boss: true, text: 'At 6 Heat or more you have 2 extra energy each turn. Heat no longer cools by itself.', short: 'Heat 6+: +2 energy', mod: { energy: (r, v) => v + (r.heat >= 6 ? 2 : 0), clean: () => 0 } },
  anvil: { name: 'The Pocket Anvil', boss: true, text: 'Gain 6 Shield every turn. Draw 1 card fewer.', short: '+6 Shield, -1 card', on: { turnStart: r => gainShield(r, 6) }, mod: { draw: (r, v) => v - 1 } },
  heart: { name: 'The Clockwork Heart', boss: true, text: 'Gain 25 maximum Health and heal it. Healing after fights stops.', short: '+25 max Health', gain: r => { r.maxHp += 25; r.hp += 25; } },
};
export const charmPool = (r, boss) => Object.keys(CHARMS).filter(c => !!CHARMS[c].boss === boss && !r.charms.includes(c) && !(r.locked || []).includes(c));
void addGrudge;
