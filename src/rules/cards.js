// Cards are plain data. `fx` is a list of effects the engine knows how to run
// (see effects.js); `up` lists what changes when the card is improved.
// bonus kinds: bet (a bet is live), won (your last bet won), played (per other
// card this turn), heat (per heat), chips (per `per` chips), shield (per `per` shield)
export const SUITS = ['blade', 'shield', 'coin', 'trick'];

const list = [
  // ---- starting deck
  { id: 'quickcut', name: 'Quick Cut', suit: 'blade', cost: 1, starter: 4, fx: [{ op: 'hit', n: 6 }], up: { fx: [{ op: 'hit', n: 10 }] } },
  { id: 'cover', name: 'Take Cover', suit: 'shield', cost: 1, starter: 3, fx: [{ op: 'shield', n: 6 }], up: { fx: [{ op: 'shield', n: 10 }] } },
  { id: 'pocket', name: 'Pocket Change', suit: 'coin', cost: 0, starter: 1, fx: [{ op: 'chips', n: 4 }, { op: 'draw', n: 1 }], up: { fx: [{ op: 'chips', n: 6 }, { op: 'draw', n: 2 }] } },
  { id: 'sleeve', name: 'Sleeve Ace', suit: 'trick', cost: 0, heat: 2, starter: 1, fx: [{ op: 'energy', n: 1 }, { op: 'draw', n: 2 }], up: { heat: 1 } },
  { id: 'scratch', name: 'Scratched Card', suit: 'trick', cost: 1, heat: 2, starter: 1, fx: [{ op: 'hit', n: 9 }, { op: 'mark', n: 2 }], up: { fx: [{ op: 'hit', n: 12 }, { op: 'mark', n: 3 }] } },

  // ---- Blades
  { id: 'riffle', name: 'Riffle Slash', suit: 'blade', cost: 1, fx: [{ op: 'hit', n: 5, times: 3 }], up: { fx: [{ op: 'hit', n: 6, times: 4 }] } },
  { id: 'bigcut', name: 'Cut the Deck', suit: 'blade', cost: 2, fx: [{ op: 'hit', n: 24 }], up: { fx: [{ op: 'hit', n: 32 }] } },
  { id: 'fan', name: 'Razor Fan', suit: 'blade', cost: 1, fx: [{ op: 'hit', n: 12, all: true }], up: { fx: [{ op: 'hit', n: 16, all: true }] } },
  { id: 'flick', name: 'Paper Cut', suit: 'blade', cost: 0, fx: [{ op: 'hit', n: 7 }], up: { fx: [{ op: 'hit', n: 10 }] } },
  { id: 'allin', name: 'Skin in the Game', suit: 'blade', cost: 1, fx: [{ op: 'hit', n: 10, bonus: { kind: 'bet', n: 7 } }], up: { fx: [{ op: 'hit', n: 13, bonus: { kind: 'bet', n: 10 } }] } },
  { id: 'flurry', name: 'Closing Flourish', suit: 'blade', cost: 1, fx: [{ op: 'hit', n: 7, bonus: { kind: 'played', n: 3 } }], up: { fx: [{ op: 'hit', n: 9, bonus: { kind: 'played', n: 4 } }] } },
  { id: 'winner', name: "Winner's Cut", suit: 'blade', cost: 1, fx: [{ op: 'hit', n: 9, bonus: { kind: 'won', n: 10 } }], up: { fx: [{ op: 'hit', n: 12, bonus: { kind: 'won', n: 12 } }] } },
  { id: 'whet', name: 'Sharpen Up', suit: 'blade', cost: 0, burn: true, fx: [{ op: 'nerve', n: 2 }, { op: 'draw', n: 1 }], up: { fx: [{ op: 'nerve', n: 3 }, { op: 'draw', n: 1 }] } },

  // ---- Shields
  { id: 'felt', name: 'Flip the Table', suit: 'shield', cost: 2, fx: [{ op: 'shield', n: 12 }], up: { fx: [{ op: 'shield', n: 17 }] } },
  { id: 'pokerface', name: 'Stone Face', suit: 'shield', cost: 1, fx: [{ op: 'shield', n: 4 }, { op: 'shake', n: 2 }], up: { fx: [{ op: 'shield', n: 6 }, { op: 'shake', n: 3 }] } },
  { id: 'hedge', name: 'Hedge', suit: 'shield', cost: 1, fx: [{ op: 'shield', n: 5, bonus: { kind: 'bet', n: 4 } }], up: { fx: [{ op: 'shield', n: 7, bonus: { kind: 'bet', n: 6 } }] } },
  { id: 'sitout', name: 'Sit This One Out', suit: 'shield', cost: 1, fx: [{ op: 'shield', n: 7 }, { op: 'cool', n: 1 }], up: { fx: [{ op: 'shield', n: 9 }, { op: 'cool', n: 2 }] } },
  { id: 'tray', name: 'Drinks Tray', suit: 'shield', cost: 1, fx: [{ op: 'shield', n: 4 }, { op: 'hit', n: 3, bonus: { kind: 'shield', per: 2, n: 1 } }], up: { fx: [{ op: 'shield', n: 6 }, { op: 'hit', n: 5, bonus: { kind: 'shield', per: 2, n: 1 } }] } },
  { id: 'velvet', name: 'Velvet Lining', suit: 'shield', cost: 1, burn: true, fx: [{ op: 'aura', n: 3 }], up: { fx: [{ op: 'aura', n: 5 }] } },
  { id: 'lielow', name: 'Lie Low', suit: 'shield', cost: 1, fx: [{ op: 'shield', n: 3, bonus: { kind: 'heat', n: 2 } }, { op: 'cool', n: 2 }], up: { fx: [{ op: 'shield', n: 5, bonus: { kind: 'heat', n: 2 } }, { op: 'cool', n: 3 }] } },

  // ---- Coins
  { id: 'chipshot', name: 'Chip Shot', suit: 'coin', cost: 1, pay: 5, fx: [{ op: 'hit', n: 18 }], up: { fx: [{ op: 'hit', n: 24 }] } },
  { id: 'raise', name: 'Raise the Stakes', suit: 'coin', cost: 0, fx: [{ op: 'raise', n: 1 }, { op: 'draw', n: 1 }], up: { fx: [{ op: 'raise', n: 2 }, { op: 'draw', n: 1 }] } },
  { id: 'insure', name: 'Side Bet', suit: 'coin', cost: 0, fx: [{ op: 'insure' }, { op: 'chips', n: 3 }, { op: 'draw', n: 1 }], up: { fx: [{ op: 'insure' }, { op: 'chips', n: 4 }, { op: 'draw', n: 2 }] } },
  { id: 'palms', name: 'Grease a Palm', suit: 'coin', cost: 0, pay: 4, fx: [{ op: 'cool', n: 3 }, { op: 'draw', n: 1 }], up: { pay: 3, fx: [{ op: 'cool', n: 4 }, { op: 'draw', n: 1 }] } },
  { id: 'talks', name: 'Money Talks', suit: 'coin', cost: 1, fx: [{ op: 'hit', n: 7, bonus: { kind: 'chips', per: 4, n: 1 } }], up: { fx: [{ op: 'hit', n: 9, bonus: { kind: 'chips', per: 3, n: 1 } }] } },
  { id: 'purse', name: 'Fat Purse', suit: 'coin', cost: 1, fx: [{ op: 'chips', n: 8 }, { op: 'shield', n: 6 }], up: { fx: [{ op: 'chips', n: 11 }, { op: 'shield', n: 8 }] } },

  // ---- Tricks
  { id: 'loaded', name: 'Loaded Die', suit: 'trick', cost: 1, heat: 3, fx: [{ op: 'hit', n: 24 }], up: { fx: [{ op: 'hit', n: 32 }] } },
  { id: 'sleight', name: 'Sleight of Hand', suit: 'trick', cost: 0, heat: 2, fx: [{ op: 'twice' }, { op: 'draw', n: 1 }], up: { heat: 1 } },
  { id: 'fix', name: 'The Fix Is In', suit: 'trick', cost: 0, heat: 2, burn: true, fx: [{ op: 'fix' }], up: { heat: 1 } },
  { id: 'smoke', name: 'Smoke Break', suit: 'trick', cost: 1, heat: 3, fx: [{ op: 'shield', n: 13 }], up: { fx: [{ op: 'shield', n: 20 }] } },
  { id: 'palm', name: 'Palm Two', suit: 'trick', cost: 0, heat: 1, fx: [{ op: 'draw', n: 3 }], up: { fx: [{ op: 'draw', n: 4 }] } },
  { id: 'hothands', name: 'Hot Hands', suit: 'trick', cost: 1, heat: 2, fx: [{ op: 'hit', n: 8, bonus: { kind: 'heat', n: 2 } }], up: { fx: [{ op: 'hit', n: 9, bonus: { kind: 'heat', n: 3 } }] } },
  { id: 'spill', name: 'Spilled Drink', suit: 'trick', cost: 1, heat: 2, fx: [{ op: 'shake', n: 4, all: true }, { op: 'hit', n: 6, all: true }], up: { fx: [{ op: 'shake', n: 5, all: true }, { op: 'hit', n: 9, all: true }] } },

  // ---- not collectable
  { id: 'iou', name: 'IOU', suit: 'junk', cost: 0, junk: true, fx: [] },
];

export const CARDS = Object.fromEntries(list.map(c => [c.id, c]));
export const POOL = list.filter(c => !c.starter && !c.junk).map(c => c.id);
export const STARTER = list.flatMap(c => Array(c.starter || 0).fill(c.id));

const cache = new Map();
/** The working numbers of a card in play, with improvements applied. */
export function spec(card) {
  const key = card.up ? card.id + '+' : card.id;
  let s = cache.get(key);
  if (!s) {
    const base = CARDS[card.id];
    s = { heat: 0, pay: 0, ...base, ...(card.up ? base.up : {}) };
    s.targeted = s.fx.some(f => ['hit', 'mark', 'shake'].includes(f.op) && !f.all);
    s.title = base.name + (card.up ? '+' : '');
    cache.set(key, s);
  }
  return s;
}
