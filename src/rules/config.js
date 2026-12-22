// Every tuning number that is not on a card or an enemy.
export const CFG = {
  hp: 60, chips: 15, energy: 3, draw: 5, handMax: 9,
  stakeHp: 5, stakeChips: 10,
  bloodPay: 5,          // damage per x when you stake health
  chipPay: 10,          // chips per x when you stake chips (your stake comes back too)
  heatMax: 10, heatWatched: 3, heatGuard: 6, heatBoss: 10,
  guardShield: 3,       // shield each enemy gains per turn while on guard
  patience: 6, impatient: 2, // after this many turns, enemies hit this much harder every turn
  coolClean: 2,         // heat lost by a turn without Tricks
  bribeCost: 10, bribeCool: 2,
  restHeal: 28,
  afterFightHeal: 6,
  tollRate: 2,          // chips per point of debt cleared before the boss
  tollKeep: 10,         // chips kept back when you pay the boss
};
