// Enemies are data: named moves plus the order they are used in.
// `loop` repeats; `loop2` takes over at half health. Traits the engine knows:
//   calls n     names a suit each turn; each card of it gives this enemy n Shield
//   ante n      hits n harder every turn you do not win a bet
//   gloat n     hits n harder whenever you lose a bet
//   grow n      hits n harder every turn
//   thorns n    each Blade you play costs you n Health
//   beat n,d    every n-th card you play in a turn costs you d Health
//   copycat n   each card you play gives it n Shield
//   armour      its Shield never expires
const hit = (n, x) => ({ op: 'hit', n, ...x }), sh = (n, x) => ({ op: 'shield', n, ...x }), pw = n => ({ op: 'power', n });
const mv = (name, ...fx) => ({ name, fx });
export const ENEMIES = {
  // ======== Floor 1: the Casino Floor
  dice: { name: 'Snake Eyes', hp: 52, moves: { roll: mv('Tumble', hit(8)), pair: mv('Double Ones', hit(4, { times: 2 })), hard: mv('Hard Eight', hit(10)) }, loop: ['roll', 'pair', 'hard'] },
  bell: { name: 'The Desk Bell', hp: 46, trait: { name: 'Service!', text: 'It rings louder every turn.' }, grow: 1, moves: { ding: mv('Ding', hit(6)), dong: mv('Ding Ding', hit(3, { times: 2 }), sh(5)) }, loop: ['ding', 'dong'] },
  match: { name: 'Lit Match', hp: 18, grow: 1, moves: { flick: mv('Flicker', hit(3)), flare: mv('Flare', hit(5)) }, loop: ['flick', 'flare'] },
  slot: { name: 'The Jackpot Jaw', hp: 80, trait: { name: 'Three reels', text: 'Every third turn it hits the jackpot. Be ready.' }, moves: { one: mv('One Seven', hit(9)), two: mv('Two Sevens', hit(7), sh(8)), jackpot: mv('JACKPOT', hit(24)) }, loop: ['one', 'two', 'jackpot'] },
  nickel: { name: 'Nickel', hp: 44, trait: { name: 'Pickpocket', text: 'Steals chips. Knock it out to get them back.' }, moves: { grab: mv('Light Fingers', hit(5), { op: 'steal', n: 5 }), hit: mv('Clatter', hit(8)) }, loop: ['grab', 'hit'] },
  dime: { name: 'Dime', hp: 52, trait: { name: 'Bodyguard', text: 'Shields its friends as well as itself.' }, moves: { wall: mv('Stack Up', sh(7, { all: true }), hit(4)), hit: mv('Topple', hit(11)) }, loop: ['hit', 'wall'] },
  wheel: { name: 'Madame Roulette', hp: 98, calls: 4, trait: { name: 'Calls a suit', text: '' }, moves: { spin: mv('Spin Out', hit(14)), ball: mv('Loose Ball', hit(4, { times: 4 })), wind: mv('Pick Up Speed', hit(9), pw(2)) }, loop: ['spin', 'wind', 'ball'] },
  phone: { name: 'The Snitch', hp: 96, trait: { name: 'Informer', text: 'Its hits grow with your Heat, and it raises your Heat.' }, moves: { call: mv('Rings Upstairs', hit(9), { op: 'heat', n: 2 }), cord: mv('Cord Whip', hit(9, { perHeat: 1 })), slam: mv('Hang Up', hit(12, { perHeat: 1 }), sh(8)) }, loop: ['call', 'cord', 'slam'] },
  claw: { name: 'The Claw', hp: 120, elite: true, trait: { name: 'Prize grabber', text: 'Snatches cards from your deck. Beat it to get them back.' }, moves: { grab: mv('Grab', hit(10), { op: 'snatch', n: 1 }), drop: mv('Drop', hit(19)), shuffle: mv('Rattle the Glass', sh(12), hit(8)) }, loop: ['grab', 'drop', 'shuffle'] },
  rake: { name: 'The Croupier', hp: 112, elite: true, gloat: 3, trait: { name: 'House cut', text: 'Whenever you lose a bet, it hits 3 harder for good.' }, moves: { sweep: mv('Sweep the Table', hit(7, { times: 2 })), take: mv('Rake It In', hit(12), { op: 'steal', n: 8 }), smile: mv('Thin Smile', sh(10), hit(9)) }, loop: ['sweep', 'take', 'smile'] },
  queen: {
    name: 'The Queen of Spades', hp: 200, boss: true, ante: 1, trait: { name: 'Ante up', text: 'Every turn you do not win a bet, she hits 1 harder.' },
    flipText: ['She turns over', 'Half her Health is gone. Now she is angry.'],
    moves: { court: mv('Royal Slap', hit(14)), spades: mv('Three of Spades', hit(5, { times: 3 })), curtsy: mv('Cold Curtsy', sh(14), hit(9)), off: mv('Heads Will Roll', hit(23)), rain: mv('Rain of Spades', hit(4, { times: 5 })), crown: mv('Sharpen the Crown', hit(12), pw(2)) },
    loop: ['court', 'spades', 'curtsy'], loop2: ['off', 'crown', 'rain'],
  },
  // ======== Floor 2: the Supper Club
  shaker: { name: 'The Shaker', hp: 58, trait: { name: 'One for the road', text: 'Slips Hangovers into your deck.' }, moves: { pour: mv('Pour', hit(7), { op: 'junk', id: 'hangover', n: 1 }), shake: mv('Shaken', hit(3, { times: 4 })), stir: mv('Stirred', hit(11)) }, loop: ['pour', 'shake', 'stir'] },
  fork: { name: 'Fork', hp: 34, moves: { poke: mv('Poke', hit(2, { times: 3 })), jab: mv('Jab', hit(8)) }, loop: ['poke', 'jab'] },
  spoon: { name: 'Spoon', hp: 40, moves: { bonk: mv('Bonk', hit(6)), cup: mv('Cover', sh(6, { all: true })) }, loop: ['bonk', 'cup'] },
  bottle: { name: 'The Magnum', hp: 78, trait: { name: 'Under pressure', text: 'It is building up to one enormous pop.' }, moves: { fizz: mv('Fizz', hit(6), sh(6)), build: mv('Pressure Builds', hit(8), sh(6)), pop: mv('POP', hit(29)) }, loop: ['fizz', 'build', 'pop'] },
  lobster: { name: 'The Lobster', hp: 60, armour: true, trait: { name: 'Shell', text: 'Its Shield never wears off.' }, moves: { shell: mv('Tuck In', sh(12), hit(5)), snap: mv('Snap', hit(12)), both: mv('Both Claws', hit(7, { times: 2 })) }, loop: ['shell', 'snap', 'both'] },
  mic: { name: 'The Crooner', hp: 74, trait: { name: 'Sad songs', text: 'Rattles you, so your hits land softer.' }, moves: { ballad: mv('Slow Ballad', hit(7), { op: 'rattle', n: 2 }), high: mv('High Note', hit(15)), encore: mv('Encore', hit(5, { times: 3 })) }, loop: ['ballad', 'high', 'encore'] },
  candelabra: { name: 'The Candelabra', hp: 72, grow: 2, trait: { name: 'Burning down', text: 'Hits 2 harder every turn. Do not wait around.' }, moves: { drip: mv('Hot Wax', hit(5)), flame: mv('Open Flame', hit(8)), three: mv('Three Wicks', hit(2, { times: 3 })) }, loop: ['drip', 'flame', 'three'] },
  cart: { name: 'The Dessert Cart', hp: 106, elite: true, trait: { name: 'Second helpings', text: 'Heals itself every third turn.' }, moves: { cream: mv('Whipped Cream', hit(12), { op: 'rattle', n: 2 }), cake: mv('Let Them Eat', hit(6, { times: 3 })), refill: mv('Second Helpings', { op: 'heal', n: 14 }, sh(12)) }, loop: ['cream', 'cake', 'refill'] },
  mask: { name: 'The Masquerade', hp: 98, elite: true, copycat: 2, trait: { name: 'Copycat', text: 'Every card you play gives it 2 Shield.' }, moves: { bow: mv('Deep Bow', hit(14)), whirl: mv('Whirl', hit(6, { times: 3 })), reveal: mv('Unmask', hit(9), pw(2)) }, loop: ['bow', 'whirl', 'reveal'] },
  piano: {
    name: 'The Grand Maestro', hp: 188, boss: true, beat: [4, 4], beat2: [3, 4], trait: { name: 'Keep the beat', text: '' },
    flipText: ['The tempo doubles', 'Now every third card costs you.'],
    moves: { scale: mv('Scales', hit(4, { times: 4 })), chord: mv('Heavy Chord', hit(17)), rest: mv('Rest', sh(15), hit(8)), crash: mv('Slam the Lid', hit(25)), trill: mv('Trill', hit(3, { times: 7 })), swell: mv('Swell', hit(12), pw(2)) },
    loop: ['scale', 'chord', 'rest'], loop2: ['crash', 'trill', 'swell'],
  },
  // ======== Floor 3: the Penthouse
  cigar: { name: 'The Cigar Box', hp: 62, trait: { name: 'Thick smoke', text: 'Raises your Heat.' }, moves: { puff: mv('Smoke Ring', hit(7), { op: 'heat', n: 1 }), stub: mv('Stub Out', hit(12)), cloud: mv('Cloud', hit(3, { times: 3 }), { op: 'heat', n: 1 }) }, loop: ['puff', 'stub', 'cloud'] },
  linkl: { name: 'Left Cufflink', hp: 40, moves: { pinch: mv('Pinch', hit(7)), shine: mv('Shine', sh(5, { all: true }), hit(3)) }, loop: ['pinch', 'shine'] },
  linkr: { name: 'Right Cufflink', hp: 40, moves: { pinch: mv('Pinch', hit(7)), shine: mv('Shine', sh(5, { all: true }), hit(3)) }, loop: ['shine', 'pinch'] },
  vault: { name: 'The Vault', hp: 58, armour: true, startShield: 22, trait: { name: 'Solid steel', text: 'Starts behind heavy Shield that never wears off.' }, moves: { lock: mv('Lock', sh(9), hit(6)), bolt: mv('Throw the Bolt', hit(16)), swing: mv('Swing Open', hit(10), pw(1)) }, loop: ['lock', 'bolt', 'swing'] },
  clock: { name: 'The Midnight Clock', hp: 84, trait: { name: 'Counting down', text: 'On every fifth turn, it strikes twelve.' }, moves: { tick: mv('Tick', hit(8)), tock: mv('Tock', hit(5, { times: 2 })), quarter: mv('Quarter To', hit(9), sh(8)), late: mv('Nearly Time', hit(6), sh(10)), twelve: mv('MIDNIGHT', hit(42)) }, loop: ['tick', 'tock', 'quarter', 'late', 'twelve'] },
  mirror: { name: 'The Vanity Mirror', hp: 66, thorns: 2, trait: { name: 'Broken glass', text: 'Each Blade you play costs you 2 Health.' }, moves: { glare: mv('Glare', hit(12)), shards: mv('Shards', hit(4, { times: 3 })), polish: mv('Polish', sh(10), hit(7)) }, loop: ['glare', 'shards', 'polish'] },
  bull: { name: 'The Golden Bull', hp: 88, trait: { name: 'Pawing the ground', text: 'Winds up, then charges.' }, moves: { paw: mv('Paw', hit(5), pw(2)), charge: mv('Charge', hit(18)), toss: mv('Toss', hit(8, { times: 2 })) }, loop: ['paw', 'charge', 'toss'] },
  ledger: { name: 'The Ledger', hp: 104, elite: true, gloat: 2, trait: { name: 'Interest', text: 'Takes chips every turn. If you lose a bet, it hits 2 harder for good.' }, moves: { bill: mv('Itemised Bill', hit(11), { op: 'steal', n: 6 }), fine: mv('Late Fee', hit(16), { op: 'steal', n: 4 }), slam: mv('Close the Book', hit(7, { times: 2 }), { op: 'steal', n: 4 }) }, loop: ['bill', 'fine', 'slam'] },
  trophy: { name: 'The Trophy', hp: 100, elite: true, grow: 1, trait: { name: 'Sore winner', text: 'Hits 1 harder every turn.' }, moves: { boast: mv('Boast', hit(10), sh(10)), swing: mv('Handles', hit(6, { times: 2 })), crush: mv('Lap of Honour', hit(18)) }, loop: ['boast', 'swing', 'crush'] },
  house: {
    name: 'The House', hp: 214, boss: true, final: true, ante: 2, calls: 3, trait: { name: 'The house rules', text: '' },
    flipText: ['The lights go red', 'The House has never been this far behind.'],
    moves: { doors: mv('Revolving Doors', hit(5, { times: 3 })), rules: mv('House Rules', hit(12), { op: 'heat', n: 1 }), chandelier: mv('Chandelier', hit(19)), locks: mv('Lock the Doors', sh(16), hit(10)), all: mv('ALL IN', hit(29)), neon: mv('Neon Storm', hit(4, { times: 6 })), debt: mv('Compound the Debt', hit(12), pw(2)) },
    loop: ['doors', 'rules', 'chandelier', 'locks'], loop2: ['all', 'neon', 'debt'],
  },
  // ======== called in by Heat
  guard: { name: 'Floor Camera', hp: 30, called: true, moves: { zap: mv('Flash', hit(8)) }, loop: ['zap'] },
  pitboss: { name: 'The Pit Boss', hp: 80, called: true, moves: { slam: mv('Shown the Door', hit(17)), two: mv('Both Fists', hit(9, { times: 2 })) }, loop: ['slam', 'two'] },
};
const E = (place, line, ...enemies) => ({ place, line, enemies });
/** The three floors. hp and hit scale the numbers above, so a whole floor can be tuned at once. */
export const ZONES = [
  {
    name: 'The Casino Floor', line: 'The doors only open inward.', hp: 1.05, hit: 1,
    easy: [E('The Lobby', 'The doors only open inward.', 'dice'), E('Reception', 'Please ring for service.', 'bell'), E('The Smoking Room', 'Strike anywhere.', 'match', 'match', 'match')],
    hard: [E('The Slot Hall', 'It has been hungry since 1931.', 'slot'), E("The Cashier's Cage", 'Mind your pockets.', 'nickel', 'dime'), E('The Red Room', 'She already knows what you will play.', 'wheel'), E('The Back Office', 'Someone upstairs is listening.', 'phone')],
    elite: [E('The Prize Arcade', 'Nobody has ever won the big one.', 'claw'), E('The Private Table', 'All bets are final.', 'rake')],
    boss: { ...E('The High Table', 'She has never folded.', 'queen'), kHp: 0.95, kHit: 0.92 },
  },
  {
    name: 'The Supper Club', line: 'Dinner is served. You are late.', hp: 1.6, hit: 1.3,
    easy: [E('The Long Bar', 'What will you be having?', 'shaker'), E('Table Nine', 'Work from the outside in.', 'fork', 'spoon')],
    hard: [E('The Wine Cellar', 'Stand well back.', 'bottle'), E('The Kitchen', 'Today it is choosing you.', 'lobster'), E('The Stage', 'This one goes out to nobody.', 'mic'), E('The Alcove', 'Romantic, in a way.', 'candelabra')],
    elite: [E('The Pastry Counter', 'There is always room for more.', 'cart'), E('The Ballroom', 'Who invited you?', 'mask')],
    boss: { ...E('Centre Stage', 'He only plays requests from the dead.', 'piano'), kHp: 0.84, kHit: 0.7 },
  },
  {
    name: 'The Penthouse', line: 'Nobody up here has ever paid for anything.', hp: 2.1, hit: 1.5,
    easy: [E('The Study', 'Do not touch the desk.', 'cigar'), E('The Dressing Room', 'A matching pair.', 'linkl', 'linkr')],
    hard: [E('The Strongroom', 'It opens for no one.', 'vault'), E('The Landing', 'It is later than you think.', 'clock'), E('The Powder Room', 'You look tired.', 'mirror'), E('The Trading Floor', 'It only charges upward.', 'bull')],
    elite: [E('The Counting Room', 'Every chip is accounted for.', 'ledger'), E('The Hall of Winners', 'There is one name on every plaque.', 'trophy')],
    boss: { ...E('The Top Floor', 'It holds your debt. All of it.', 'house'), kHp: 0.77, kHit: 0.62 },
  },
];
