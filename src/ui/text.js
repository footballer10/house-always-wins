// Turns rules data into words and card markup.
import { spec } from '../rules/cards/index.js';
import { EFFECTS } from '../rules/effects.js';
import { preview } from '../rules/preview.js';
import { costOf, creditFor, shieldOf, moveOf, enemyHit } from '../rules/combat.js';
import { icon, cardArt } from './art.js';

export const SUIT_NAME = { blade: 'Blade', shield: 'Shield', coin: 'Coin', trick: 'Trick', junk: 'Debt' };

const span = list => { const lo = Math.min(...list), hi = Math.max(...list); return lo === hi ? `${lo}` : `${lo}-${hi}`; };
/** The badge on a card: its real total right now, everything counted. */
function badge(pv) {
  const f = Object.values(pv.foes), bits = [], ko = f.some(x => x.ko);
  if (f.length) {
    bits.push(`<span class="dmg ${ko ? 'ko' : ''} ${new Set(f.map(x => x.n)).size > 1 ? 'range' : ''}">${icon('blade')}<b>${span(f.map(x => x.n))}</b>${ko ? '<em>KO</em>' : ''}</span>`);
    if (f.some(x => !x.ko && x.lands < x.n)) bits.push(`<span class="lands">${span(f.map(x => x.lands))} gets in</span>`);
  } else if (pv.later) bits.push(`<span class="dmg later"><em>next</em>${icon('blade')}<b>${pv.later}</b></span>`);
  if (pv.shield) bits.push(`<span class="dmg guard">${icon('shield')}<b>${pv.shield}</b></span>`);
  return bits.length ? `<span class="does n${bits.length}">${bits.join('')}</span>` : '';
}
/** Card words. With a preview, numbers show what the card would do right now. */
export function cardText(card, pv) {
  const s = spec(card);
  if (s.junk) return s.note;
  const parts = s.fx.map((f, i) => {
    const v = pv?.fx[i] ?? f.n, shown = v === f.n ? `<b>${v}</b>` : `<b class="${v > f.n ? 'plus' : 'minus'}">${v}</b>`;
    return EFFECTS[f.op].text(f, shown);
  });
  if (s.pay) parts.unshift(`Pay ${s.pay} chips.`);
  if (s.burn) parts.push('<i>Once a fight.</i>');
  return parts.join(' ');
}
export function cardHtml(card, r, { key = '', cls = '', tag = 'button' } = {}) {
  const s = spec(card), live = r && r.combat, pv = live && !r.combat.over && r.combat.phase === 'player' && r.combat.hand.some(k => k.uid === card.uid) ? preview(r, card.uid) : null, cost = costOf(live ? r : null, card), free = cost < s.cost, credit = live && !s.junk ? creditFor(r, card) : 0;
  return `<${tag} class="card ${s.suit} ${card.up ? 'improved' : ''} ${s.rare ? 'rare' : ''} ${card.plays > 1 ? 'gilded' : ''} ${cls}" data-uid="${card.uid ?? ''}" ${tag === 'button' ? 'type="button"' : ''}>
    ${s.junk && !s.sober ? '' : `<span class="cost ${free ? 'free' : ''}">${cost}</span>`}
    ${credit ? `<span class="credit">${icon('coin')}${credit}</span>` : ''}
    ${s.heat ? `<span class="hot">${icon('flame')}<b>${s.heat}</b></span>` : ''}
    <span class="picbox">${cardArt(card.id)}</span>${pv ? badge(pv) : ''}
    <span class="name">${s.title}</span>
    <span class="words"><span>${cardText(card, pv)}</span></span>
    <span class="foot">${icon(s.suit)}${s.rare ? 'Rare ' : ''}${SUIT_NAME[s.suit]}</span>
    ${card.plays > 1 ? `<span class="times">x${card.plays}</span>` : ''}
    ${key ? `<kbd>${key}</kbd>` : ''}
  </${tag}>`;
}
/** What an enemy is about to do, as icons with exact numbers. */
export function intentHtml(r, e) {
  const m = moveOf(e);
  const bits = m.fx.map(f => {
    if (f.op === 'hit') return `<span class="i-hit">${icon('blade')}${enemyHit(r, e, f)}${f.times ? `<small>x${f.times}</small>` : ''}</span>`;
    if (f.op === 'shield') return `<span class="i-shield">${icon('shield')}${shieldOf(e, f)}</span>`;
    if (f.op === 'power') return `<span class="i-power">${icon('up')}+${f.n}</span>`;
    if (f.op === 'steal') return `<span class="i-steal">${icon('coin')}-${f.n}</span>`;
    if (f.op === 'heat') return `<span class="i-heat">${icon('flame')}+${f.n}</span>`;
    if (f.op === 'heal') return `<span class="i-heal">${icon('heart')}+${shieldOf(e, f)}</span>`;
    if (f.op === 'rattle') return `<span class="i-power">${icon('down')}You -${f.n}</span>`;
    if (f.op === 'junk') return `<span class="i-power">${icon('card')}+1 junk</span>`;
    if (f.op === 'snatch') return `<span class="i-steal">${icon('card')}-1</span>`;
    return '';
  });
  return `<div class="nums">${bits.join('')}</div><div class="mv">${m.name}</div>`;
}
