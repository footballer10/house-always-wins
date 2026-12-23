import { CARDS } from '../rules/cards/index.js';
import { FOES2, HEROART } from './foes.js';
// All artwork, drawn as flat vector shapes. O is the shared outline colour.
const O = '#1a0a18', GOLD = '#f4b93e', CREAM = '#fff3d9', RED = '#dc3350', BLUE = '#2f86d8', PURP = '#9a4fe6', GREEN = '#1f9a6b';
const S = `stroke="${O}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const s = w => `stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (box, body, cls = '') => `<svg class="${cls}" viewBox="${box}" aria-hidden="true">${body}</svg>`;

// ---------- small icons (24 x 24) ----------
const ICON = {
  blade: `<path d="M19.5 2.5 9.5 12.5l2.8 2.8 9.2-10.8z" fill="currentColor"/><path d="m6.4 11 6.8 6.8-2 2-2.3-2.2-3.3 3.6-2.8-2.8 3.6-3.3L4.400 13z" fill="currentColor"/>`,
  shield: `<path d="M12 2 3.500 5v7c0 5 3.500 8.500 8.500 10 5-1.500 8.500-5 8.500-10V5z" fill="currentColor"/>`,
  coin: `<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="${O}" stroke-width="2.600" opacity=".55"/><circle cx="12" cy="12" r="4.600" fill="none" stroke="${O}" stroke-width="2" opacity=".55"/>`,
  trick: `<path d="M12 1.500 14.800 9l7.700 3-7.700 3L12 22.500 9.200 15 1.500 12 9.200 9z" fill="currentColor"/>`,
  heart: `<path d="M12 21C4 15 2 11.500 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3.500-2 7-10 13z" fill="currentColor"/>`,
  flame: `<path d="M12 1.500c1 4 6.500 6.500 6.500 13A6.500 7.500 0 0 1 12 22.500a6.500 7.500 0 0 1-6.500-8c0-3 1.500-4.500 2.500-6.500.8 1.500 1.500 2 2.200 2C11 7.500 10.500 4.500 12 1.500z" fill="currentColor"/>`,
  bolt: `<path d="M13.500 1.500 4 13.500h6.500L9 22.500l10-13h-6.500z" fill="currentColor"/>`,
  up: `<path d="M12 2 3 12h5.500v9h7v-9H21z" fill="currentColor"/>`,
  down: `<path d="M12 22 3 12h5.500V3h7v9H21z" fill="currentColor"/>`,
  skull: `<path d="M3 10c0-11 18-11 18 0 0 3-1.500 5-3.500 6v5.500h-11V16C4.500 15 3 13 3 10z" fill="currentColor"/><circle cx="8.500" cy="10.500" r="2.300" fill="${O}"/><circle cx="15.500" cy="10.500" r="2.300" fill="${O}"/>`,
  what: `<path d="M7 8c0-7 11-7 11 0 0 4-5.500 4-5.500 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="12.500" cy="21" r="2.400" fill="currentColor"/>`,
  cup: `<path d="M3 9h14v5c0 9-14 9-14 0zM17 10c6-1 5 7-1 6" fill="currentColor"/><path d="M17 11c4-1 3 4-.5 4M7 6c-2-2 2-2 0-4M12 6c-2-2 2-2 0-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  crown: `<path d="M3 20 1.500 6l6 5L12 3l4.500 8 6-5L21 20z" fill="currentColor"/>`,
  fist: `<path d="M3 9c0-3 4-3 4.500-1C8 5 12 5 12.500 8c.5-2 4.500-2 4.500 1 1-1 4-1 4 2v5c0 4-3 6-8 6s-10-1-10-6z" fill="currentColor"/>`,
  moon: `<path d="M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z" fill="currentColor"/>`,
  card: `<rect x="5" y="2" width="14" height="20" rx="2.500" fill="currentColor"/>`,
  sound: `<path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16 8.500c2 2 2 5 0 7M18.500 6c3.500 3.500 3.500 8.500 0 12" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>`,
  mute: `<path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>`,
  junk: `<path d="m5 5 14 14M19 5 5 19" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`,
};
export const icon = (name, cls = '') => svg('0 0 24 24', ICON[name], 'ico ' + cls);

// ---------- pieces used in card pictures (drawn in a 130 x 76 box) ----------
const at = (x, y, r, body, k = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${body}</g>`;
const pc = (fill = CREAM, mark = '', mc = RED) => `<rect x="-14" y="-20" width="28" height="40" rx="4" fill="${fill}" ${s(3.5)}/>${mark ? mini(mark, mc) : ''}`;
const mini = (m, c) => ({
  spade: `<path d="M0-10C-4-4-9-1-9 4c0 5 6 5 8 2l-2 5h6L1 6c2 3 8 3 8-2 0-5-5-8-9-14z" fill="${c}"/>`,
  heart: `<path d="M0 9C-7 4-9 0-9-4a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 4-2 8-9 13z" fill="${c}"/>`,
  star: `<path d="M0-11 3-3l8 3-8 3-3 8-3-8-8-3 8-3z" fill="${c}"/>`,
  line: `<path d="M-6-8 6 8" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
}[m]);
const knife = (f = '#e9edf5') => `<path d="M0-30c8 10 8 22 6 34H-6c0-12 0-22 6-34z" fill="${f}" ${s(3.5)}/><rect x="-9" y="4" width="18" height="6" rx="2" fill="${GOLD}" ${s(3)}/><rect x="-5" y="10" width="10" height="18" rx="4" fill="#6b2140" ${s(3)}/>`;
const chip = (c = GOLD) => `<circle r="15" fill="${c}" ${s(3.5)}/><circle r="7.500" fill="${CREAM}"/><path d="M0-15v5M0 10v5M-15 0h5M10 0h5" stroke="${CREAM}" stroke-width="4"/>`;
const flat = (c = GOLD) => `<path d="M-18-3v7c0 9 36 9 36 0v-7z" fill="${c}" ${s(3.5)}/><ellipse cy="-3" rx="18" ry="7" fill="${c}" ${s(3.5)}/><ellipse cy="-3" rx="8" ry="3" fill="${CREAM}"/>`;
const die = (c, pips) => `<rect x="-17" y="-17" width="34" height="34" rx="7" fill="${c}" ${s(3.5)}/>${pips.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.600" fill="${CREAM}"/>`).join('')}`;
const shieldP = (c = BLUE) => `<path d="M0-26-22-18v18c0 14 10 22 22 26 12-4 22-12 22-26v-18z" fill="${c}" ${s(3.5)}/><path d="M0-26v52c12-4 22-12 22-26v-18z" fill="#fff" opacity=".2"/>`;
const hand = (c = CREAM) => `<path d="M-14 24v-22l-6-8c-2-4 3-7 6-4l6 6v-18c0-5 7-5 7 0v14-18c0-5 7-5 7 0v18-14c0-5 7-5 7 0v28c0 8-4 12-6 18z" fill="${c}" ${s(3.5)}/>`;
const flameP = (c = '#ff8a2b') => `<path d="M0-28C4-14 20-8 20 9 20 21 10 27 0 27S-20 21-20 9c0-9 5-13 7-20 3 5 5 6 7 6C-3-12-5-20 0-28z" fill="${c}" ${s(3.5)}/><path d="M0 0c2 6 8 8 8 15 0 6-4 9-8 9s-8-3-8-9c0-6 6-8 8-15z" fill="#ffe07a"/>`;
const slash = (c = '#fff') => `<path d="M-40 22C-14 14 14-4 40-26 22 6-6 24-40 22z" fill="${c}"/>`;
const puff = (c = '#c9bfe0') => `<path d="M-30 14c-12 0-12-16 0-17 0-14 18-18 23-7 6-12 26-8 25 5 14-1 16 19 2 19z" fill="${c}" ${s(3.5)}/>`;
const face = (c = CREAM) => `<circle r="25" fill="${c}" ${s(3.5)}/><path d="M-14-5h9M5-5h9M-9 11H9" ${s(4)}/>`;

const PIC = {
  quickcut: at(65, 38, 0, slash()) + at(70, 38, 50, knife()),
  cover: at(65, 38, 0, shieldP()),
  pocket: at(42, 46, -12, chip()) + at(68, 34, 8, chip(RED)) + at(92, 48, 0, chip()),
  sleeve: `<path d="M8 76V48l44-14 12 24-16 18z" fill="#6b2140" ${s(3.5)}/><path d="m50 32 14 28 8-4-14-28z" fill="${CREAM}" ${s(3.5)}/>` + at(86, 32, 28, pc(CREAM, 'spade', O)),
  scratch: at(65, 38, 8, pc(CREAM, 'heart') , 1.45) + `<path d="m44 20 40 34M52 12l38 32" stroke="${PURP}" stroke-width="5" stroke-linecap="round"/>`,
  riffle: at(40, 40, -28, pc(CREAM, 'line')) + at(62, 36, -6, pc(CREAM, 'line')) + at(86, 40, 18, pc(CREAM, 'line')) + at(68, 44, 0, slash('#ffd0d6')),
  bigcut: at(48, 40, -14, pc(CREAM, 'heart'), 1.25) + at(84, 40, 14, pc(CREAM, 'spade', O), 1.25) + at(66, 34, 0, knife()),
  fan: [-50, -25, 0, 25, 50].map(r => `<g transform="translate(65 76) rotate(${r}) translate(0 -36)">${knife()}</g>`).join(''),
  flick: at(80, 34, 62, pc(CREAM, 'line')) + `<path d="M8 30h34M14 44h30M4 58h32" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`,
  allin: at(42, 50, 0, flat(RED)) + at(42, 40, 0, flat(GOLD)) + at(42, 30, 0, flat(RED)) + at(90, 38, 24, knife()),
  flurry: at(34, 44, -30, knife()) + at(60, 36, 0, knife()) + at(86, 34, 30, knife()) + at(110, 44, 60, knife(), .8),
  winner: at(65, 38, 0, `<path d="M-24-24h48c0 26-10 34-20 36v8h12v8h-32v-8h12v-8c-10-2-20-10-20-36z" fill="${GOLD}" ${s(3.5)}/>`) + at(65, 32, 0, mini('spade', RED), .9),
  whet: `<rect x="22" y="48" width="86" height="18" rx="4" fill="#8f9bb5" ${s(3.5)}/>` + at(66, 32, 78, knife()) + at(104, 20, 0, mini('star', '#fff'), .8),
  felt: `<path d="M22 58 34 14h68l10 44z" fill="${GREEN}" ${s(3.5)}/><path d="M36 58v14M98 58v14" ${s(7)}/>` + at(66, 34, 0, mini('spade', CREAM), 1.1),
  pokerface: at(65, 38, 0, face()),
  hedge: at(48, 38, 0, shieldP()) + at(88, 44, 0, chip()),
  sitout: `<rect x="42" y="12" width="46" height="34" rx="8" fill="${RED}" ${s(3.5)}/><rect x="36" y="44" width="58" height="12" rx="4" fill="${RED}" ${s(3.5)}/><path d="M42 56v16M88 56v16" ${s(6)}/>`,
  tray: `<ellipse cx="65" cy="54" rx="50" ry="11" fill="#c8d0e0" ${s(3.5)}/><path d="M36 16h22l-4 34H40z" fill="${GOLD}" ${s(3.5)}/><path d="M74 22h24L86 38v12h6-12V38z" fill="#7fd6e8" ${s(3.5)}/>`,
  velvet: `<path d="M16 6h98v64c-12 6-20-6-32 0-12 6-22-6-34 0-12 6-20-4-32 0z" fill="#8c1f45" ${s(3.5)}/><path d="M40 10v54M65 10v56M90 10v54" stroke="#b8325f" stroke-width="7"/>`,
  lielow: `<path d="M20 56c0-10 90-10 90 0 0 8-90 8-90 0z" fill="#3b2a52" ${s(3.5)}/><path d="M40 52c0-30 6-36 25-36s25 6 25 36z" fill="#3b2a52" ${s(3.5)}/><path d="M39 46h52" stroke="${GOLD}" stroke-width="7"/>`,
  chipshot: at(90, 38, 20, chip(), 1.3) + `<path d="M8 28h44M2 42h50M14 56h36" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`,
  raise: at(38, 60, 0, flat()) + at(38, 50, 0, flat(RED)) + at(74, 60, 0, flat()) + at(74, 50, 0, flat(RED)) + at(74, 40, 0, flat()) + at(74, 30, 0, flat(RED)) + at(108, 34, 0, `<path d="M0-22-15-4h8v24H7V-4h8z" fill="${CREAM}" ${s(3.5)}/>`),
  insure: at(44, 40, 0, chip(RED), 1.2) + at(86, 40, 0, chip(BLUE), 1.2) + `<path d="M56 40h18" stroke="${O}" stroke-width="5" stroke-dasharray="1 8" stroke-linecap="round"/>`,
  palms: at(76, 46, 90, hand(), 1.05) + at(56, 24, 0, chip(), .9),
  talks: `<path d="M20 10h90c6 0 6 40 0 40H62L44 68V50H20c-6 0-6-40 0-40z" fill="${CREAM}" ${s(3.5)}/>` + at(65, 30, 0, chip(), .95),
  purse: `<path d="M65 24c34 0 44 46 14 46H51c-30 0-20-46 14-46z" fill="#a35a1f" ${s(3.5)}/><path d="M46 24 40 8c14 6 36 6 50 0l-6 16z" fill="#a35a1f" ${s(3.5)}/>` + at(65, 48, 0, chip(), .85),
  loaded: at(65, 38, 14, die(PURP, [[-8, -8], [8, 8], [-8, 8], [8, -8], [-8, 0], [8, 0]]), 1.35) + at(108, 18, 0, mini('star', '#fff')),
  sleight: at(46, 42, -18, pc(PURP, 'star', CREAM), 1.2) + at(84, 38, 14, pc(CREAM, 'star', PURP), 1.2),
  fix: `<rect x="26" y="12" width="78" height="54" rx="8" fill="#3b2a52" ${s(3.5)}/>` + [42, 65, 88].map(x => `<rect x="${x - 9}" y="22" width="19" height="34" rx="3" fill="${CREAM}" ${s(2.5)}/><path d="M${x - 5} 31h10l-6 17" fill="none" stroke="${RED}" stroke-width="4.500" stroke-linejoin="round"/>`).join(''),
  smoke: at(74, 32, 0, puff(), 1.2) + `<path d="m14 66 40-12" stroke="${CREAM}" stroke-width="9" stroke-linecap="round"/><path d="m46 56 8-2" stroke="#ff8a2b" stroke-width="9" stroke-linecap="round"/>`,
  palm: at(65, 44, 0, hand(), 1.15) + at(40, 30, -24, pc(CREAM, 'spade', O), .8) + at(94, 30, 24, pc(CREAM, 'heart'), .8),
  hothands: at(44, 40, 0, flameP(), 1) + at(88, 44, 8, hand(), 1.05),
  spill: `<g transform="rotate(70 60 36)"><path d="M42 8h36L64 34v18h10-28 10V34z" fill="#7fd6e8" ${s(3.5)}/></g><path d="M78 52c14-8 44 0 36 12-6 8-44 8-50 2-4-6 6-10 14-14z" fill="${PURP}" ${s(3.5)}/>`,
  iou: `<rect x="28" y="10" width="74" height="56" rx="4" fill="#d8cdb4" ${s(3.5)}/><text x="65" y="49" text-anchor="middle" font-family="Alfa Slab One" font-size="28" fill="${RED}">IOU</text>`,
};
// Newer cards describe their picture in the card data as "piece x y turn mark size", joined with |.
const line = (d, w = 5, c = O) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const sh = (d, c, w = 3.5) => `<path d="${d}" fill="${c}" ${s(w)}/>`;
const PIECE = {
  knife: () => knife(), card: m => pc(CREAM, m || 'line', { spade: O, star: PURP }[m] || RED), chip: () => chip(), shield: () => shieldP(), flame: () => flameP(), puff: () => puff(), hand: () => hand(), face: () => face(),
  star: () => at(0, 0, 0, mini('star', GOLD), 1.5), heart: () => at(0, 0, 0, sh('M0 11C-9 5-12 0-12-5a6 6 0 0 1 12-1 6 6 0 0 1 12 1c0 5-3 10-12 16z', RED, 2.5), 1.6),
  bubble: () => sh('M-46-22h92c6 0 6 38 0 38H-4l-18 18v-18h-24c-6 0-6-38 0-38z', CREAM) + line('M-28-9h56M-28 3h36', 5, '#b79ab0'),
  pin: () => line('M0-24v50', 5) + line('M0-24v50', 2, '#fff') + `<circle cy="-24" r="9" fill="${RED}" ${s(3.5)}/>`,
  skull: () => sh('M-22-4c0-30 44-30 44 0 0 8-4 12-8 14v12h-28V10c-4-2-8-6-8-14z', CREAM) + `<circle cx="-9" cy="-4" r="6" fill="${O}"/><circle cx="9" cy="-4" r="6" fill="${O}"/>` + line('M-5 14v7M5 14v7', 3),
  hat: () => sh('M-36 14c0-8 72-8 72 0 0 7-72 7-72 0z', '#3b2a52') + sh('M-21 12c0-32 4-38 21-38s21 6 21 38z', '#3b2a52') + line('M-20 5h40', 6, GOLD),
  door: () => `<rect x="-19" y="-32" width="38" height="64" rx="3" fill="#a35a1f" ${s(3.5)}/>` + line('M-10-22h20v18h-20zM-10 6h20v16h-20z', 3) + `<circle cx="13" cy="2" r="3.5" fill="${GOLD}"/>`,
  coat: () => sh('M-12-30h24l20 14-6 20-8-4v32h-36V0l-8 4-6-20z', '#8c1f45') + line('M0-24v54', 3) + line('M-12-30 0-12 12-30', 4, GOLD),
  glass: () => sh('M-18-26h36L4 0v20h12v7h-32v-7h12V0z', '#7fd6e8') + sh('M-11-14h22L0-1z', PURP, 2),
  table: () => sh('M-46-12h92v11h-92z', GREEN) + line('M-34 2v26M34 2v26', 8) + sh('M-46-12h92l-8-8h-76z', '#2bbd83'),
  pillow: () => sh('M-26-14c8 4 44 4 52 0 4 8 4 20 0 28-8-4-44-4-52 0-4-8-4-20 0-28z', '#c99be8'),
  shoe: () => sh('M-28 12c0-18 4-30 12-30 6 14 22 18 36 20 8 2 8 10 8 14h-34l-4-6-6 14h-8z', RED),
  jar: () => sh('M-18-22h36v6c8 4 8 40 0 44h-36c-8-4-8-40 0-44z', '#bfe6ee') + `<g transform="translate(-6 16) scale(.55)">${chip()}</g><g transform="translate(9 14) scale(.55)">${chip(RED)}</g><g transform="translate(2 2) scale(.55)">${chip()}</g>`,
  bill: () => `<rect x="-29" y="-17" width="58" height="34" rx="4" fill="#4fae7a" ${s(3.5)}/><circle r="9" fill="${CREAM}"/>` + line('M-21-9v18M21-9v18', 4, CREAM),
  arrow: () => sh('M0-24-17-4h9v26H8V-4h9z', CREAM),
  finger: () => sh('M-30-8h24c2-12 10-14 14-10l-4 10h24c8 0 8 12 0 12H14v16h-24l-20-6z', CREAM),
  eye: () => sh('M-34 0C-16-26 16-26 34 0 16 26-16 26-34 0z', CREAM) + `<circle r="13" fill="${PURP}" ${s(3)}/><circle r="6" fill="${O}"/><circle cx="4" cy="-5" r="3" fill="#fff"/>`,
  ring: () => `<circle cy="6" r="17" fill="none" stroke="${O}" stroke-width="13"/><circle cy="6" r="17" fill="none" stroke="${GOLD}" stroke-width="6.500"/>` + sh('M-9-20l5-7H4l5 7-9 10z', '#7fd6e8', 3),
  plug: () => line('M-40 24C-20 30-10 10 0 12', 6) + sh('M-14-8h28v14C14 20-14 20-14 6z', '#6b7a99') + line('M-7-8v-14M7-8v-14', 6, CREAM),
  mirror: () => `<ellipse rx="21" ry="29" fill="${GOLD}" ${s(3.5)}/><ellipse rx="14" ry="21" fill="#bfe6ee" ${s(3)}/>` + line('M-6 8 6-10M0 14 8 2', 4, '#fff'),
  fist: () => sh('M-22-14c0-8 10-9 12-3 1-7 11-7 12 0 1-6 11-6 12 1 2-4 10-3 10 4v18c0 14-8 20-22 20S-24 20-24 6z', CREAM) + line('M-10-14v13M2-14v13M14-12v11M-22 4h20', 3.500),
  rope: () => line('M-40-6C-20 24 20 24 40-6', 11) + line('M-40-6C-20 24 20 24 40-6', 6, RED) + line('M-42-14v44M42-14v44', 8, GOLD) + `<circle cx="-42" cy="-18" r="7" fill="${GOLD}" ${s(3)}/><circle cx="42" cy="-18" r="7" fill="${GOLD}" ${s(3)}/>`,
  book: () => `<rect x="-25" y="-28" width="50" height="56" rx="5" fill="#2f5f9c" ${s(3.5)}/>` + line('M-16-28v56', 4) + `<rect x="-7" y="-17" width="24" height="13" rx="2" fill="${GOLD}"/>`,
  ice: () => sh('M-22-12 0-26l22 14v24L0 26l-22-14z', '#a9e4f5') + line('M-22-12 0 2l22-14M0 2v24', 3, '#fff'),
  moon: () => sh('M8-28a28 28 0 1 0 18 40A24 24 0 0 1 8-28z', '#ffe07a'),
  clock: () => `<circle r="28" fill="${GOLD}" ${s(3.5)}/><circle r="20" fill="${CREAM}" ${s(3)}/>` + line('M0-12V0l9 6', 4.500),
  fan: () => [-60, -30, 0, 30, 60].map((r, i) => `<g transform="rotate(${r})">${sh('M-4 2-9-40H9L4 2z', i % 2 ? '#ffb3c4' : RED, 3)}</g>`).join('') + `<circle r="5" fill="${GOLD}" ${s(3)}/>`,
  umbrella: () => line('M0-20v42c0 8 11 8 11 0', 5) + sh('M-34 0c4-36 64-36 68 0-8-7-14-7-22 0-6-7-18-7-24 0-8-7-14-7-22 0z', PURP),
  gem: () => sh('M-20-12-10-24h20l10 12L0 22z', '#7fd6e8') + line('M-20-12h40M-7-12 0 20 7-12', 2.500, '#fff'),
  curtain: () => sh('M-36-28h72v52c-10 8-14-4-24 2-10 6-14 2-24 0-10 0-16 8-24-2z', '#8c1f45') + line('M-18-24v44M0-24v46M18-24v44', 5, '#b8325f') + line('M-40-28h80', 7, GOLD),
  tray: () => sh('M-34 0c0-8 68-8 68 0s-68 10-68 0z', '#c8d0e0') + sh('M-20-4c0-22 40-22 40 0z', '#e8edf6') + `<circle cy="-22" r="4" fill="${GOLD}" ${s(3)}/>`,
  gavel: () => `<g transform="rotate(-35)"><rect x="-4" y="-4" width="8" height="42" rx="3" fill="#a35a1f" ${s(3)}/><rect x="-22" y="-20" width="44" height="22" rx="5" fill="#7a3d12" ${s(3.5)}/></g>` + line('M10 28h30', 8),
  mask: () => sh('M-34-12c12-8 22-6 34 0 12-6 22-8 34 0 0 22-14 32-24 24-6-4-14-4-20 0C-20 20-34 10-34-12z', PURP) + `<ellipse cx="-14" cy="-1" rx="7" ry="5" fill="${CREAM}"/><ellipse cx="14" cy="-1" rx="7" ry="5" fill="${CREAM}"/>`,
  cup: () => sh('M-22-12h38v14c0 22-38 22-38 0z', CREAM) + line('M16-8c16-2 14 16-2 14', 5) + line('M-10-22c-5-6 5-8 0-14M4-22c-5-6 5-8 0-14', 4, '#fff'),
  ball: () => `<circle cy="-4" r="25" fill="${PURP}" ${s(3.5)}/><circle cx="-8" cy="-12" r="7" fill="#e2c4ff"/>` + sh('M-20 28c0-12 40-12 40 0z', GOLD),
  thread: () => sh('M-18-24h36v8h-36zM-18 16h36v8h-36z', '#a35a1f') + sh('M-14-16h28v32h-28z', RED) + line('M-13-8l26 5M-13 0l26 5M-13 8l26 5', 2.500, '#ffb3c4') + line('M14 10c18 0 10 20 26 14', 3, RED),
  bird: () => sh('M-24-8c8-14 22-8 22 0 10 0 20 6 26 16-16 10-34 6-38-6z', '#3b2a52') + sh('M-6 0C0-22 16-24 24-22 22-6 12 6 0 6z', '#54407a') + `<circle cx="-14" cy="-6" r="2.500" fill="${GOLD}"/>`,
  candle: () => sh('M-9-4H9v32H-9z', CREAM) + sh('M-18 26h36v6h-36z', GOLD) + at(0, -16, 0, flameP(), .5),
  slotm: () => PIC.fix,
};
export const drawPieces = str => str.split('|').map(p => {
  const [name, x, y, ...rest] = p.split(' '), nums = rest.filter(v => !isNaN(v)).map(Number), mark = rest.find(v => isNaN(v));
  // in card data the size may come right after a word, or as the second number
  return at(x, y, nums[0] || 0, PIECE[name](mark), nums[1] || 1);
}).join('');
export const cardArt = id => svg('0 0 130 76', PIC[id] || (CARDS[id].art ? drawPieces(CARDS[id].art) : ''), 'pic');
export const bigArt = name => svg('-42 -42 84 84', PIECE[name](), 'bigart');

// ---------- charms (64 x 64) ----------
const CH = {
  matchbook: `<rect x="14" y="20" width="36" height="34" rx="3" fill="${RED}" ${s(4)}/><path d="M14 44h36" ${s(4)}/><path d="M24 20V8M32 20V5M40 20V8" stroke="${CREAM}" stroke-width="5"/><circle cx="32" cy="6" r="4" fill="#ff8a2b"/><circle cx="24" cy="9" r="3.500" fill="${O}"/><circle cx="40" cy="9" r="3.500" fill="${O}"/>`,
  glove: `<g transform="translate(32 34) scale(.95)">${hand('#3a2a4a')}</g><path d="M18 52h27" stroke="${GOLD}" stroke-width="5"/>`,
  twoheaded: `<circle cx="25" cy="30" r="18" fill="${GOLD}" ${s(4)}/><circle cx="41" cy="36" r="18" fill="${GOLD}" ${s(4)}/><path d="M35 33h3M44 33h3M36 42c3 3 7 3 10 0" ${s(3.5)}/>`,
  bloodring: `<circle cx="32" cy="41" r="16" fill="none" stroke="${O}" stroke-width="13"/><circle cx="32" cy="41" r="16" fill="none" stroke="${GOLD}" stroke-width="6"/><path d="m20 14 6-8h12l6 8-12 14z" fill="${RED}" ${s(4)}/>`,
  halo: `<ellipse cx="32" cy="18" rx="22" ry="8" fill="none" stroke="${O}" stroke-width="12"/><ellipse cx="32" cy="18" rx="22" ry="8" fill="none" stroke="#cfd6e4" stroke-width="5.500"/><circle cx="32" cy="42" r="14" fill="${CREAM}" ${s(4)}/><path d="M26 40h2M36 40h2M27 47c3 3 7 3 10 0" ${s(3.5)}/>`,
  loser: `<circle cx="32" cy="32" r="23" fill="${BLUE}" ${s(4)}/><path d="M22 27h4M38 27h4M22 44c5-7 15-7 20 0" ${s(4)}/><path d="M43 32c4 6 3 9 0 9s-4-3 0-9z" fill="#9be4ff"/>`,
};
// Newer charms are built from the same pieces as card pictures: piece, turn, size.
const CH2 = {
  thimble: () => sh('M-14 20c0-46 28-46 28 0z', '#c8d0e0') + line('M-15 14h30', 5, GOLD) + `<circle cx="-4" cy="-4" r="2.500"/><circle cx="5" cy="-4" r="2.500"/><circle cy="4" r="2.500"/>`,
  horseshoe: () => line('M-14 20C-28-26 28-26 14 20', 15) + line('M-14 20C-28-26 28-26 14 20', 8, '#c8d0e0'), dentures: () => sh('M-18-14c8-8 12 0 18 0s10-8 18 0c4 14-4 12-6 34-6 4-8-14-12-14s-6 18-12 14c-2-22-10-20-6-34z', GOLD),
  flask: () => sh('M-6-26H6v8c14 4 12 40 6 44h-24c-6-4-8-40 6-44z', '#8f9bb5') + line('M-8 4H8', 5, RED), knuckles: () => die('#6b7a99', [[-8, -8], [8, 8], [0, 0]]) , feather: () => sh('M-14 26C-26-8 0-28 18-26 22-4 8 16-14 26z', GREEN) + `<circle cx="6" cy="-10" r="8" fill="${GOLD}"/><circle cx="6" cy="-10" r="4" fill="${PURP}"/>` + line('M-20 32 4-8', 3),
  candle: () => PIECE.candle(), umbrella: () => PIECE.umbrella(), whistle: () => sh('M-24-10h30v-6h8v6c14 4 12 26-4 26-14 0-14-12-14-14h-20z', '#c8d0e0') + `<circle cx="8" cy="4" r="5" fill="${O}"/>`,
  abacus: () => sh('M-24-22h48v44h-48z', '#a35a1f') + `<rect x="-17" y="-15" width="34" height="30" fill="${CREAM}"/>` + line('M-17-6h34M-17 7h34', 2) + [[-10, -6, RED], [0, -6, RED], [-4, 7, BLUE], [10, 7, BLUE]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="5" fill="${c}" ${s(2)}/>`).join(''),
  ledgerleaf: () => sh('M-18-26h36v44l-8 8-6-6-6 6-6-6-10 6z', CREAM) + line('M-10-14h20M-10-4h20M-10 6h12', 4, '#4fae7a'), cuff: () => sh('M-22-14h44v28h-44z', CREAM) + `<circle r="6" fill="${GOLD}" ${s(3)}/>` + line('M-22 20h44', 5, RED),
  mirrorshard: () => sh('M-6-28 18-4 4 28-18 6z', '#bfe6ee') + line('M-6-14 6 4', 4, '#fff'), receipt: () => sh('M-15-26l5 4 5-4 5 4 5-4 5 4 5-4v52l-5-4-5 4-5-4-5 4-5-4-5 4z', CREAM) + line('M-8-12H8M-8-3H8M-8 6h9', 3.500), metronome: () => sh('M-9-26H9l12 50h-42z', '#a35a1f') + line('M0 16 14-20', 4, GOLD) + line('M-18 14h36', 4),
  fuse: () => `<circle cy="6" r="19" fill="#3b2a52" ${s(3.5)}/>` + line('M8-12c2-10 10-12 16-10', 4) + at(24, -22, 0, mini('star', '#ff8a2b'), .9), wishbone: () => line('M-16 24C-18-4-6-10 0-20 6-10 18-4 16 24', 13) + line('M-16 24C-18-4-6-10 0-20 6-10 18-4 16 24', 7, CREAM), teacup: () => PIECE.cup(),
  crown: () => sh('M-24 18-28-16l14 12L0-22 14-4l14-12-4 34z', '#ffe9a8') + line('M-24 18h48', 5, RED), blackcard: () => at(0, 0, -10, pc('#1c1020', 'star', GOLD), 1.35), skeleton: () => at(0, -4, 0, PIECE.skull(), .75) + line('M0 14v16M0 28h9M0 22h7', 5, GOLD),
  devil: () => sh('M-14-6h28v32h-28z', RED) + sh('M-14-6h14v-10h-14z', '#c8d0e0') + at(6, -18, 0, flameP(), .5), anvil: () => sh('M-28-14h52c0 10-8 14-16 14v10h10v10h-32V10h8V0c-12 0-20-4-22-14z', '#6b7a99'), heart: () => PIECE.heart() + `<circle cy="0" r="7" fill="${GOLD}" ${s(3)}/>` + line('M0-4v4h3', 2.500),
};
export const charmArt = id => (CH[id] ? svg('0 0 64 64', CH[id], 'charm-art') : svg('-34 -34 68 68', CH2[id](), 'charm-art'));

// ---------- enemies (240 x 240) ----------
const eye = (x, y, r = 14, look = 0, lid = 0, iris = O) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="${CREAM}" ${s(5)}/><circle cx="${x + look}" cy="${y + 2}" r="${r * .45}" fill="${iris}"/>${lid ? `<path d="M${x - r - 4} ${y - r + (lid > 0 ? -2 : 9)}L${x + r + 4} ${y - r + (lid > 0 ? 9 : -2)}" ${s(9)}/>` : ''}</g>`;
const teeth = (x, y, w, n, h, up) => `<path d="M${x} ${y}` + Array.from({ length: n }, (_, i) => `l${w / n / 2} ${up ? -h : h}l${w / n / 2} ${up ? h : -h}`).join('') + `z" fill="${CREAM}" ${s(3.5)}/>`;
const stack = (n, x, y, w, c1, c2) => Array.from({ length: n }, (_, i) => `<g transform="translate(${x + (i % 2 ? 4 : -3)} ${y - i * 24})"><path d="M${-w}-6v18c0 ${w * .34} ${2 * w} ${w * .34} ${2 * w} 0V-6z" fill="${i % 2 ? c2 : c1}" ${S}/><path d="M${-w * .55} 8v14M0 12v14M${w * .55} 8v14" stroke="${CREAM}" stroke-width="9"/><ellipse cy="-6" rx="${w}" ry="${w * .26}" fill="${i % 2 ? c2 : c1}" ${S}/></g>`).join('');

const FOE = {
  dice: () => `
    <g transform="rotate(-9 92 140)"><rect x="24" y="72" width="136" height="136" rx="26" fill="${RED}" ${S}/><path d="M24 180v2c0 14 12 26 26 26h84c14 0 26-12 26-26v-2z" fill="#a81f3d"/><rect x="24" y="72" width="136" height="136" rx="26" fill="none" ${S}/>
      ${eye(92, 120, 25, 3, 1)}<path d="M50 162h84c0 32-84 32-84 0z" fill="${O}"/>${teeth(54, 163, 76, 5, 13)}</g>
    <g transform="rotate(12 184 104)"><rect x="140" y="38" width="86" height="86" rx="18" fill="${CREAM}" ${S}/>${eye(183, 70, 17, -3, -1, RED)}<path d="M158 98c14 10 34 10 50 0" fill="none" ${s(6)}/><path d="m170 104 4 9 6-7" fill="#fff" ${s(3.5)}/></g>`,
  slot: () => `
    <path d="M206 128h14V64" fill="none" ${s(15)}/><path d="M206 128h14V64" fill="none" stroke="#c8d0e0" stroke-width="6"/><circle class="knob" cx="220" cy="56" r="14" fill="${RED}" ${S}/>
    <path d="M40 60C40 8 188 8 188 60v160H40z" fill="#7a1b86" ${S}/><path d="M52 60c0-34 124-34 124 0z" fill="${GOLD}" ${s(5)}/>
    ${eye(92, 46, 15, 3, 1)}${eye(136, 46, 15, -3, -1)}
    <rect x="52" y="72" width="124" height="52" rx="8" fill="${O}"/>
    ${[0, 1, 2].map(i => `<g class="reel r${i + 1}"><rect x="${58 + i * 39}" y="78" width="34" height="40" rx="4" fill="${CREAM}"/><path class="seven" d="M${65 + i * 39} 88h20l-11 24" fill="none" stroke="#b9ac92" stroke-width="7" stroke-linejoin="round"/></g>`).join('')}
    <path d="M48 138h132v62c0 10-132 10-132 0z" fill="${O}" ${s(5)}/><path d="M80 178c10-10 58-10 68 0l6 22H74z" fill="${RED}"/>
    ${teeth(52, 140, 124, 6, 22)}${teeth(54, 204, 120, 6, 18, true)}
    <rect x="30" y="212" width="168" height="18" rx="6" fill="${GOLD}" ${S}/>`,
  nickel: () => `${stack(5, 118, 196, 58, '#6f8fae', '#4b6a8a')}<path d="M66 112h104v22c0 12-32 14-40 0h-24c-8 14-40 12-40 0z" fill="${O}"/>${eye(94, 124, 12, 5)}${eye(142, 124, 12, 5)}<path d="M98 158c14 10 30 8 42-4" fill="none" ${s(6)}/><path d="M176 170c26-6 34-24 30-40" fill="none" ${s(15)}/><path d="M176 170c26-6 34-24 30-40" fill="none" stroke="#6f8fae" stroke-width="6"/><circle cx="206" cy="124" r="13" fill="${GOLD}" ${s(5)}/>`,
  dime: () => `${stack(6, 120, 200, 72, '#1f9a6b', '#167550')}${eye(94, 112, 14, 0, 1)}${eye(146, 112, 14, 0, -1)}<rect x="86" y="140" width="68" height="22" rx="6" fill="${CREAM}" ${s(5)}/><path d="M103 140v22M120 140v22M137 140v22" ${s(4)}/>`,
  wheel: () => {
    const seg = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, b = a + Math.PI / 8, p = (r, t) => `${(120 + r * Math.cos(t)).toFixed(1)} ${(128 + r * Math.sin(t)).toFixed(1)}`; return `<path d="M${p(98, a)}A98 98 0 0 1 ${p(98, b)}L${p(66, b)}A66 66 0 0 0 ${p(66, a)}z" fill="${i % 2 ? RED : '#2a1526'}" stroke="${GOLD}" stroke-width="3"/>`; }).join('');
    return `<circle cx="120" cy="128" r="106" fill="#8a4a1c" ${S}/><g class="spin">${seg}<circle cx="120" cy="47" r="8" fill="#fff" ${s(3)}/></g><circle cx="120" cy="128" r="64" fill="#a35a1f" ${S}/>
    <path d="M78 104c6-12 26-14 34-2M128 102c8-12 28-10 34 2" fill="#5fc9b0" ${s(5)}/>${eye(95, 116, 14, 3)}${eye(145, 116, 14, 3)}
    <path d="m78 106-10-8M84 100l-6-10M162 106l10-8M156 100l6-10" ${s(5)}/>
    <path d="M98 154c8-8 16-8 22-2 6-6 14-6 22 2-10 18-34 18-44 0z" fill="${RED}" ${s(5)}/><path d="M100 155h40" ${s(3.5)}/>
    <path d="m84 34 8-26 16 14 12-20 12 20 16-14 8 26z" fill="${GOLD}" ${S}/><circle cx="120" cy="22" r="6" fill="${RED}"/>`;
  },
  phone: () => `
    <path d="M60 214h120l-14-26H74z" fill="#3a2a4a" ${S}/><rect x="54" y="208" width="132" height="20" rx="8" fill="${GOLD}" ${S}/>
    <rect x="102" y="104" width="36" height="90" fill="#3a2a4a" ${S}/><circle cx="120" cy="196" r="0"/>
    <path d="M138 128c40 0 46 34 40 54s-22 18-20 34" fill="none" ${s(11)}/><path d="M138 128c40 0 46 34 40 54s-22 18-20 34" fill="none" stroke="${RED}" stroke-width="4"/>
    <circle cx="114" cy="74" r="56" fill="#4a3560" ${S}/><circle cx="114" cy="74" r="44" fill="${GOLD}" ${s(5)}/>
    ${eye(97, 58, 13, 6, 1)}${eye(131, 58, 13, 6, -1)}
    <circle cx="114" cy="94" r="17" fill="${O}"/><path d="M104 90h20M103 97h22" stroke="${GOLD}" stroke-width="3.500" stroke-linecap="round"/>
    <g class="receiver"><path d="M178 40c26 0 26 92 0 92l-8-16c8-10 8-50 0-60z" fill="#3a2a4a" ${S}/><path d="M160 30h28v24h-28zM160 118h28v24h-28z" fill="${GOLD}" ${s(5)}/></g>
    <path class="ring" d="M210 40c10 14 10 30 0 44M224 30c16 20 16 44 0 64" fill="none" stroke="${GOLD}" stroke-width="6" stroke-linecap="round"/>`,
  queen: e => {
    const mad = e && e.flipped, skin = mad ? '#ff9f9f' : CREAM, dress = mad ? '#7d0f2c' : '#2c1740', trim = mad ? '#ff5d3a' : PURP;
    const half = `
      <path d="M46 118c0-34 30-40 74-40s74 6 74 40z" fill="${dress}" ${s(5)}/><path d="M88 80 120 118l32-38z" fill="${trim}" ${s(4)}/><path d="m64 116 14-24M176 116l-14-24" stroke="${GOLD}" stroke-width="6"/>
      <path d="M74 74c-10-54 102-54 92 0-2 14-14 10-16-2V46H90v26c-2 12-14 16-16 2z" fill="${O}"/>
      <path d="M90 42c0-14 60-14 60 0v18c0 20-16 32-30 32S90 80 90 60z" fill="${skin}" ${s(5)}/>
      <path d="m95 48 18 ${mad ? 9 : 5}M145 48l-18 ${mad ? 9 : 5}" ${s(5)}/><circle cx="105" cy="60" r="5" fill="${mad ? RED : O}"/><circle cx="135" cy="60" r="5" fill="${mad ? RED : O}"/>
      ${mad ? `<path d="M106 74h28l-4 9h-20z" fill="${O}" ${s(3)}/><path d="m109 75 4 6 4-6 4 6 4-6 4 6 3-6" fill="#fff"/>` : `<path d="M112 77c4-4 12-4 16 0-4 5-12 5-16 0z" fill="${RED}" ${s(2.5)}/>`}
      <path d="m84 34-4-26 20 13 20-19 20 19 20-13-4 26z" fill="${GOLD}" ${s(5)}/><circle cx="120" cy="25" r="5" fill="${RED}"/>`;
    return `<rect x="34" y="-10" width="172" height="250" rx="16" fill="${mad ? '#ffd9cf' : '#fff8e6'}" ${S}/><rect x="46" y="2" width="148" height="226" rx="8" fill="none" stroke="${mad ? RED : GOLD}" stroke-width="4"/>
      <clipPath id="qh"><rect x="48" y="4" width="144" height="110"/></clipPath>
      <g clip-path="url(#qh)">${half.replace(/<path d="m84 34/, '<path d="m84 34')}</g><g transform="rotate(180 120 115)"><g clip-path="url(#qh)">${half}</g></g>
      <path d="M46 115h148" ${s(5)}/><g transform="translate(62 24)">${mini('spade', mad ? RED : O)}</g><g transform="translate(178 206) rotate(180)">${mini('spade', mad ? RED : O)}</g>`;
  },
  guard: () => `<path d="M112 128v70M112 160l-42 56M112 160l42 56" fill="none" ${s(16)}/><path d="M112 128v70M112 160l-42 56M112 160l42 56" fill="none" stroke="#8f9bb5" stroke-width="6"/>
    <g class="pan"><rect x="50" y="62" width="124" height="72" rx="14" fill="#52607d" ${S}/><path d="M50 104h124v16c0 8-6 14-14 14H64c-8 0-14-6-14-14z" fill="#3d4963"/><rect x="50" y="62" width="124" height="72" rx="14" fill="none" ${S}/>
    <circle cx="78" cy="98" r="36" fill="${O}"/><circle cx="78" cy="98" r="27" fill="#7fd6e8" ${s(5)}/><circle cx="76" cy="100" r="11" fill="${O}"/><circle cx="86" cy="89" r="6" fill="#fff"/><path d="M40 66 108 78" ${s(11)}/>
    <circle class="rec" cx="152" cy="84" r="9" fill="#ff3b3b" ${s(4)}/></g><path d="M72 58h84v-8H72zM84 50c0-34 60-34 60 0z" fill="#2a1526" ${s(5)}/><path d="M84 47h60" stroke="${RED}" stroke-width="7"/>`,
  pitboss: () => `<circle cx="26" cy="160" r="24" fill="#8f9bb5" ${S}/><circle cx="214" cy="160" r="24" fill="#8f9bb5" ${S}/><path d="M14 156h22M204 156h22" ${s(4)}/>
    <rect x="40" y="52" width="160" height="158" rx="16" fill="#52607d" ${S}/><rect x="56" y="68" width="128" height="126" rx="10" fill="#6b7a99" ${s(5)}/>
    <path d="M60 210v16h34v-16M146 210v16h34v-16" fill="#3d4963" ${S}/>
    ${eye(90, 98, 15, 3, 1, RED)}${eye(150, 98, 15, -3, -1, RED)}<circle cx="120" cy="124" r="17" fill="${GOLD}" ${s(5)}/><path d="M120 112v10M108 124h4M128 124h4" ${s(4)}/>
    <path d="M86 156c20-12 48-12 68 0" fill="none" ${s(7)}/><path d="m146 154 30 8" ${s(13)}/><path d="m146 154 24 6" stroke="#a35a1f" stroke-width="7" stroke-linecap="round"/><circle cx="176" cy="162" r="5" fill="#ff8a2b"/>
    <path d="M120 192 88 176v32zM120 192l32-16v32z" fill="${RED}" ${s(5)}/><circle cx="120" cy="192" r="8" fill="${RED}" ${s(4)}/>
    <path d="M42 54h156v-10H42zM66 44C66-2 174-2 174 44z" fill="#2a1526" ${S}/><path d="M67 38h106" stroke="${GOLD}" stroke-width="8"/>`,
};
export const enemyArt = (kind, e) => svg(kind === 'queen' ? '20 -18 200 266' : '0 0 240 240', (FOE[kind] || FOES2[kind])(e), 'foe-art');

export const heroArt = hero => (hero === 'sharp' ? sharpArt() : svg('0 0 100 100', HEROART[hero], 'sharp'));
const sharpArt = () => svg('0 0 100 100', `
  <circle cx="50" cy="50" r="47" fill="#5a1838" stroke="${GOLD}" stroke-width="5"/>
  <path d="M16 90c4-20 16-24 34-24s30 4 34 24C64 99 36 99 16 90z" fill="#2a1526" ${s(4)}/><path d="m40 67 10 16 10-16z" fill="${CREAM}" ${s(3)}/>
  <rect x="31" y="30" width="38" height="42" rx="12" fill="${CREAM}" ${s(4)}/><path d="M28 46h44v7c0 8-14 9-18 1h-8c-4 8-18 7-18-1z" fill="${PURP}" ${s(3)}/><circle cx="40" cy="51" r="3" fill="#fff"/><circle cx="60" cy="51" r="3" fill="#fff"/>
  <path d="M42 63c5 4 12 3 16-2" fill="none" ${s(3.5)}/>
  <g transform="rotate(-7 50 34)"><path d="M14 36h72v-7H14zM30 29c0-26 40-26 40 0z" fill="#2a1526" ${s(4)}/><path d="M30 27h40" stroke="${GOLD}" stroke-width="5"/></g>
  <g transform="translate(82 22) rotate(18) scale(.55)">${pc(CREAM, 'spade', O)}</g>`, 'sharp');

export const logoArt = () => svg('0 0 640 250', `
  <g transform="translate(320 128)">${[-52, -26, 26, 52, 0].map((r, i) => `<g transform="rotate(${r}) translate(0 -60) scale(2.200)">${pc(['#dc3350', '#2f86d8', '#f4b93e', '#9a4fe6', CREAM][i], 'spade', i === 4 ? O : CREAM)}</g>`).join('')}</g>`, 'logo-art');
