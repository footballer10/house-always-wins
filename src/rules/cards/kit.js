// Shorthand for writing cards. A card is plain data: a list of effects (see ../effects.js).
export const H = (n, x) => ({ op: 'hit', n, ...x });          // deal damage
export const HA = (n, x) => ({ op: 'hit', n, all: true, ...x });
export const S = (n, bonus) => ({ op: 'shield', n, ...(bonus && { bonus }) });
export const E = (op, n = 1, x) => ({ op, n, ...x });          // any other effect
export const B = (kind, n, per) => ({ kind, n, ...(per && { per }) }); // a bonus on a hit or shield
export const T = times => ({ times });
export const next = (...fx) => ({ op: 'omen', fx });           // happens at the start of your next turn
/** suit, cost, id, name, art, effects, improved (effects or changed fields), extras */
export const make = (hero, suit) => (id, name, cost, art, fx, up, x = {}) =>
  ({ id, name, hero, suit, cost, art, fx, up: Array.isArray(up) ? { fx: up } : up, ...x });
