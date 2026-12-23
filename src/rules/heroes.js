// Playable characters. `perk` is described here and handled in combat.js.
export const HEROES = {
  sharp: { name: 'The Cardsharp', hp: 62, chips: 15, perk: 'Loaded sleeves', perkText: 'Tricks are your trade. Your deck holds the strongest ones, and Heat makes your bets pay.', style: 'Cheats, and rides the Heat', short: 'Tricks and Heat' },
  bouncer: { name: 'The Bouncer', hp: 72, chips: 10, perk: 'Grudge', perkText: 'Every hit you take or block gives 1 Grudge, up to 10. Spend it on huge swings.', style: 'Takes hits, then hits back', short: 'Hits build Grudge' },
  heiress: { name: 'The Heiress', hp: 50, chips: 35, perk: 'Good credit', perkText: 'Out of energy? Pay 10 chips for each point you are missing.', style: 'Solves problems with money', short: '10 chips = 1 energy' },
  seer: { name: 'The Fortune Teller', hp: 66, chips: 20, perk: 'Second sight', perkText: 'Bets stay open until you play your second card. Omens land at the start of your next turn.', style: 'Plans one turn ahead', short: 'Bet after 1 card' },
};
