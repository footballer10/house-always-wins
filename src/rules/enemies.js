// Enemies are data too: named moves plus the order they are used in.
// `loop` repeats after `open`; `loop2` takes over once health drops to half.
export const ENEMIES = {
  dice: {
    name: 'Snake Eyes', hp: 52, moves: {
      roll: { name: 'Tumble', fx: [{ op: 'hit', n: 8 }] },
      pair: { name: 'Double Ones', fx: [{ op: 'hit', n: 4, times: 2 }] },
      hard: { name: 'Hard Eight', fx: [{ op: 'hit', n: 10 }] },
    }, loop: ['roll', 'pair', 'hard'],
  },
  slot: {
    name: 'The Jackpot Jaw', hp: 92,
    trait: { name: 'Three reels', text: 'Every third turn it hits the jackpot. Be ready.' },
    moves: {
      one: { name: 'One Seven', reels: 1, fx: [{ op: 'hit', n: 10 }] },
      two: { name: 'Two Sevens', reels: 2, fx: [{ op: 'hit', n: 8 }, { op: 'shield', n: 8 }] },
      jackpot: { name: 'JACKPOT', reels: 3, fx: [{ op: 'hit', n: 25 }] },
    }, loop: ['one', 'two', 'jackpot'],
  },
  nickel: {
    name: 'Nickel', hp: 50, thief: true,
    trait: { name: 'Pickpocket', text: 'Steals chips. Knock it out to get them back.' },
    moves: {
      grab: { name: 'Light Fingers', fx: [{ op: 'hit', n: 6 }, { op: 'steal', n: 5 }] },
      hit: { name: 'Clatter', fx: [{ op: 'hit', n: 9 }] },
    }, loop: ['grab', 'hit'],
  },
  dime: {
    name: 'Dime', hp: 60,
    trait: { name: 'Bodyguard', text: 'Shields Nickel as well as itself.' },
    moves: {
      wall: { name: 'Stack Up', fx: [{ op: 'shield', n: 7, all: true }, { op: 'hit', n: 5 }] },
      hit: { name: 'Topple', fx: [{ op: 'hit', n: 12 }] },
    }, loop: ['hit', 'wall'],
  },
  wheel: {
    name: 'Madame Roulette', hp: 135, calls: 4,
    trait: { name: 'Calls a suit', text: 'Each card of the called suit gives it 4 Shield.' },
    moves: {
      spin: { name: 'Spin Out', fx: [{ op: 'hit', n: 16 }] },
      ball: { name: 'Loose Ball', fx: [{ op: 'hit', n: 4, times: 4 }] },
      wind: { name: 'Pick Up Speed', fx: [{ op: 'hit', n: 10 }, { op: 'power', n: 2 }] },
    }, loop: ['spin', 'wind', 'ball'],
  },
  phone: {
    name: 'The Snitch', hp: 155,
    trait: { name: 'Informer', text: 'Its hits grow with your Heat, and it raises your Heat.' },
    moves: {
      call: { name: 'Rings Upstairs', fx: [{ op: 'hit', n: 14 }, { op: 'heat', n: 2 }] },
      cord: { name: 'Cord Whip', fx: [{ op: 'hit', n: 15, perHeat: 1 }] },
      slam: { name: 'Hang Up', fx: [{ op: 'hit', n: 17, perHeat: 1 }, { op: 'shield', n: 8 }] },
    }, loop: ['call', 'cord', 'slam'],
  },
  queen: {
    name: 'The Queen of Spades', hp: 296, boss: true, ante: 1,
    trait: { name: 'Ante up', text: 'Every turn you do not win a bet, she hits 1 harder.' },
    moves: {
      court: { name: 'Royal Slap', fx: [{ op: 'hit', n: 15 }] },
      spades: { name: 'Three of Spades', fx: [{ op: 'hit', n: 5, times: 3 }] },
      curtsy: { name: 'Cold Curtsy', fx: [{ op: 'shield', n: 14 }, { op: 'hit', n: 9 }] },
      off: { name: 'Collect the Debt', fx: [{ op: 'hit', n: 24 }] },
      rain: { name: 'Rain of Spades', fx: [{ op: 'hit', n: 4, times: 5 }] },
      crown: { name: 'Sharpen the Crown', fx: [{ op: 'hit', n: 12 }, { op: 'power', n: 2 }] },
    }, loop: ['court', 'spades', 'curtsy'], loop2: ['off', 'crown', 'rain'],
  },
  // ---- called in by Heat
  guard: {
    name: 'Floor Camera', hp: 30, called: true,
    moves: { zap: { name: 'Flash', fx: [{ op: 'hit', n: 9 }] } }, loop: ['zap'],
  },
  pitboss: {
    name: 'The Pit Boss', hp: 80, called: true,
    moves: {
      slam: { name: 'Shown the Door', fx: [{ op: 'hit', n: 18 }] },
      two: { name: 'Both Fists', fx: [{ op: 'hit', n: 10, times: 2 }] },
    }, loop: ['slam', 'two'],
  },
};

export const FIGHTS = [
  { id: 'lobby', place: 'The Lobby', enemies: ['dice'], line: 'The doors only open inward.' },
  { id: 'slots', place: 'The Slot Hall', enemies: ['slot'], line: 'It has been hungry since 1931.' },
  { id: 'cage', place: "The Cashier's Cage", enemies: ['nickel', 'dime'], line: 'Mind your pockets.' },
  { id: 'wheel', place: 'The Red Room', enemies: ['wheel'], line: 'She already knows what you will play.' },
  { id: 'phone', place: 'The Back Office', enemies: ['phone'], line: 'Someone upstairs is listening.' },
  { id: 'queen', place: 'The High Table', enemies: ['queen'], line: 'She holds your debt. All of it.', boss: true },
];
