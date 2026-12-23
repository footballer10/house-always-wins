// Every tuning number that is not on a card, a charm or an enemy.
export const CFG = {
  energy: 3, draw: 5, handMax: 9,
  // by zone: what a Health stake costs, and the damage it pays per x
  stakeHp: [6, 8, 10], bloodPay: [5, 8, 11],
  stakeChips: 10, chipPay: 10,
  heatMax: 10, heatWatched: 3, heatGuard: 6, heatBoss: 10, heatBurn: 2,
  guardShield: [3, 5, 7],
  hotHit: [1, 2, 3],    // at guard Heat and above, every enemy hit is this much harder
  maxMult: 6,           // no bet ever pays more than this
  cardPlays: 3, extraChips: 5, // a won card plays at most this often; each x beyond that pays chips
  maxPlays: 4,          // the most any one card can play, however it is doubled
  patience: 6, impatient: 2, // after this many turns, enemies hit this much harder every turn
  endHeal: 3, endImprove: 3, // a bet that ends the fight: Health healed per x, and the x at which a staked card improves
  coolClean: 2, bribeCost: 10, bribeCool: 2,
  creditRate: 10,       // chips the Heiress pays per missing energy
  restHeal: 0.4, afterFightHeal: 5, zoneHeal: 0.6,
  tollRate: 3, tollKeep: 10,
  loot: { fight: [9, 5], elite: [22, 8], boss: [40, 10] }, // chips after a fight: base, plus up to
  price: { card: 32, rare: 60, charm: 85, remove: 40, removeStep: 15, heal: 28, healN: 15 },
};
