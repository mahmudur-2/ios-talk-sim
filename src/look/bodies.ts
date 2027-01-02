// Her light, as lists. Each body is a stack of parts on a stage of 340 px, the lowest first. One drawer (glass/light) reads them in the
// app and in a browser; the lock card's still poses come from the same lists. Only place, size, turn and how see-through ever move.
// The list is the truth for what is built; the design page gives the direction and the reasons and is corrected from here.
import { THEMES } from './themes.ts';

export const VERSION = 1;

export type Two<T> = { dark: T; light: T };
// colours from a centre outward (a CSS radial gradient: 1 is the farthest corner); at: the centre, in percent
export type Paint = string | { at?: readonly [number, number]; stops: readonly (readonly [string, number])[] };
export type Part = {
  id: string;
  kind?: 'disc' | 'ring' | 'arc' | 'shape' | 'box' | 'lamps';   // disc when nothing is said
  across: number;
  at?: readonly [number, number];                      // px from the centre: right, down
  paint: Two<Paint>;
  show: Two<number>;                                   // how visible, 0 to 1
  soft?: number;                                       // its edge fades as a blur of this many px would make it fade
  adds?: true;                                         // in dark its light adds to the light under it
  deepens?: boolean;                                    // in light its colour deepens the colour under it
  line?: number;                                       // ring, arc: how thick
  follows?: 'centre' | 'outer';                        // which of the two followers of her loudness
  swells?: number;                                     // so much larger at full loudness
  brightens?: number;                                  // so much more visible at full loudness
  voice?: true;                                        // only her own voice shows it (white means voice)
  drift?: readonly [number, number, number];           // px sideways, px up and down, seconds for one round
  turns?: number;                                      // seconds for one turn; below 0 the other way
  length?: readonly [number, number];                  // arc: a part of a turn, at rest and at full loudness
  touches?: readonly [number, number, number, number]; // shape (solid colours only): where it touches its box: top, right, bottom, left, in percent ...
  becomes?: readonly [number, number, number, number]; // ... and what it slowly changes to and back
  every?: number;                                      // shape: seconds for that
  fades?: readonly [number, number, number];           // down to this and back; seconds for that; where in it it begins, 0 to 1
  tall?: number; corners?: number; rim?: Two<string>;  // box: its height, its corners, the colour of its line
  grid?: readonly [number, number, number];            // lamps: columns, rows, px from lamp to lamp
  wave?: readonly [number, number, number];            // lamps at rest: from, to (0 to 1), seconds for one wave
  band?: number;                                       // lamps while she thinks: seconds for one band from left to right
  halo?: Halo;                                         // lamps: the glow of a lit one
  page?: true;                                         // only on a page, never in the small seat of the bar ...
  seat?: true;                                         // ... and only in that seat
  bar?: true;                                          // with seat: only in the app's own bar, not in the black pill at the top of the phone (card.ts)
};
export type Halo = readonly [number, Two<number>];     // how soft, how visible

// The things she holds, as points in her light: where the five strings have their place, and what each kind looks like.
export type Kind = 'now' | 'waiting' | 'ready' | 'yes';
export type Dot = {
  across: number; show: number;
  line?: number;                                       // hollow: a ring this thick
  breathes?: readonly [number, number, number];        // from, to (parts of show), seconds
  nearer?: number;                                     // this part of the way to her centre
  halo?: Halo; band?: Halo;                            // a soft glow; a plain ring round it (this wide, this visible)
  glint?: number;                                      // four fine rays, this long from tip to tip
};
export type Holds = {
  at: readonly (readonly [number, number, number?])[]; // px from the centre: right, down; and how much farther out at full loudness
  kinds: Record<Kind, Dot>;
  drift?: number;                                      // px, each in its own time
  round?: number;                                      // seconds in which all of them travel once around her
  corners?: number;                                    // a square with these corners; round when nothing is said
  petal?: readonly [number, number, number, number, number];   // an uneven shape turned toward her: its height as a part of its width, then as Part.touches
  gap?: number;                                        // px of the page's colour round each, so that it stands off the line it sits on
  heart?: readonly [number, Two<string>];              // a small centre of another colour
  empty?: Two<string>;                                 // the line of a place that holds nothing
  calls: 'ring' | 'bounce' | 'glow' | Track;           // what a ready one does now and then (glow: nothing more); the last: her track closes
};
export type Track = { across: number; line: number; paint: Two<string> };
export const CALL = { every: 7, lasts: 1.3, across: 29, from: 0.4, to: 1.9, show: 0.7, bounce: 0.1 } as const;   // seconds, px
export const DRIFTS = [7, 8, 9, 10, 11] as const;      // seconds for one round, by string
export const STILL_MS = 200;                           // from one state to another when the phone asks for less movement

// seat: how much of the stage fills the seat; upright: thinking does not turn her; calm: her voice moves what is round her, not her size
export type Body = { seat: number; parts: readonly Part[]; holds: Holds; upright?: true; calm?: true };

export const clear = 'rgba(0,0,0,0)';
const both = <T,>(x: T): Two<T> => ({ dark: x, light: x }), same = both<number>;
const CLEAN = THEMES.clean.color, ZINC = THEMES.zinc.color;

const FIVE = [[96, -78], [-118, -34], [-88, 84], [112, 58], [0, -132]] as const, ANGLES = FIVE.map(([x, y]) => (Math.atan2(y, x) * 180) / Math.PI);
const on = (across: number, line: number, degrees: number, louder = 0) => { const a = (degrees * Math.PI) / 180, r = (across - line) / 2; return [r * Math.cos(a), r * Math.sin(a), louder] as const; };
const KINDS: Record<Kind, Dot> = {
  now: { across: 8, show: 0.85, breathes: [0.65, 1, 3.2] },
  waiting: { across: 6, show: 0.38 },
  ready: { across: 11, show: 1, halo: [7, same(0.9)] },
  yes: { across: 10, show: 1, halo: [7, { dark: 0.55, light: 0 }] },
};
const MOTES: Holds = { at: FIVE, drift: 4, calls: 'ring', kinds: { ...KINDS, now: { ...KINDS.now, nearer: 0.2 } } };

// An orb without an edge: one geometry, two looks. At night she is light: colours that add, and her voice turns her heart white. By day she
// is coloured glass: colours that deepen, and her voice deepens her heart; a white heart would read as a hole in her. Its two sides never
// stand more than about 60 px apart and their edges are long: one orb, never two balls.
// drop: in the small seat of the bar she has an edge, a drop of glass with her light in it. Without one she was a second blue disc there, out of focus, beside the one of the chosen place (his eyes and Google's, Jan 2).
// the glow round her: it falls off without a bend, because a bend in a fall shows as a faint ring on a light page
const glow = (rgb: string, a: number): Paint => ({ stops: [1, 0.8426, 0.6914, 0.5472, 0.4109, 0.2841, 0.1689, 0.0694, 0].map((k, i) => [`rgba(${rgb},${+(a * k).toFixed(4)})`, +(0.085 * i).toFixed(3)] as const) });
type OrbLook = { aura: Two<Paint>; left: Two<string>; right: Pick<Part, 'paint' | 'show' | 'deepens'>; top: Two<string>; heart: Two<string>; voice: Two<string>; covers?: true; holds: Holds; drop: Two<Paint> };
const orb = (o: OrbLook) => ({ seat: 236, holds: o.holds, parts: [
  { id: 'aura', across: 360, page: true, show: { dark: 1, light: 0.5 }, follows: 'outer', brightens: 0.6, swells: 0.08, paint: o.aura },
  { id: 'left', across: 154, at: [-24, -13], soft: 38, adds: true, deepens: true, show: { dark: 0.9, light: 0.6 }, follows: 'outer', drift: [8, 6, 9], paint: o.left },
  { id: 'right', across: 154, at: [24, 26], soft: 38, adds: true, follows: 'outer', drift: [-7, 8, 11], ...o.right },
  { id: 'top', across: 110, at: [2, -28], soft: 32, adds: true, deepens: true, show: { dark: 0.34, light: 0.3 }, follows: 'outer', drift: [7, -7, 13], paint: o.top },
  { id: 'drop', across: 172, seat: true, bar: true, show: same(1), follows: 'centre', paint: o.drop },
  { id: 'core', across: 66, at: [-4, -11], soft: 26, show: { dark: 0.62, light: 0 }, follows: 'centre', paint: o.heart },
  { id: 'core by day', across: 90, at: [-2, -6], soft: 30, deepens: !o.covers, show: { dark: 0, light: o.covers ? 0.55 : 0.36 }, follows: 'centre', paint: o.heart },
  { id: 'voice', across: 66, at: [-4, -11], soft: 17, voice: true, show: { dark: 0.98, light: 0 }, follows: 'centre', swells: 0.25, paint: o.voice },
  { id: 'voice by day', across: 70, at: [-2, -6], soft: 22, deepens: !o.covers, voice: true, show: { dark: 0, light: 0.8 }, follows: 'centre', swells: 0.25, paint: o.voice },
] }) as const satisfies Body;

export const BODIES = {
  orb: orb({
    aura: { dark: glow('59,156,255', 0.2), light: glow('0,113,227', 0.2) },
    left: both('#3b9cff'), right: { paint: both('#7a68ff'), show: { dark: 0.95, light: 0.62 }, deepens: true }, top: { dark: '#8fc4ff', light: '#7fd0ff' },
    heart: { dark: '#c4e0ff', light: '#2f7fee' }, voice: { dark: '#f2f8ff', light: '#1f5fe0' }, holds: MOTES,
    drop: { dark: { at: [36, 30], stops: [['#e9f4ff', 0], ['#a9d3ff', 0.2], ['#4f9fff', 0.48], ['#6c68f5', 0.74], ['#4a3fc8', 1]] }, light: { at: [36, 30], stops: [['#e4f2ff', 0], ['#8cc6ff', 0.24], ['#2f86f2', 0.54], ['#5f52dd', 0.8], ['#4a3fc8', 1]] } },
  }),
  ember: orb({
    aura: { dark: glow('255,183,140', 0.18), light: glow('217,104,47', 0.18) },
    left: { dark: '#ffb78c', light: '#ffa06a' }, right: { paint: both('#788cff'), show: { dark: 0.8, light: 0.35 } }, top: { dark: '#ffe6a6', light: '#ffd98a' },
    heart: { dark: '#ffd9b8', light: '#f58a4b' }, voice: { dark: '#fff3d6', light: '#e8602a' }, covers: true,   // by day her cool side and her heart only lie there: peach times blue is mud
    holds: { ...MOTES, heart: [2, { dark: '#fff3d6', light: '#ffb78c' }] },
    drop: { dark: { at: [36, 30], stops: [['#fff6e2', 0], ['#ffdcb8', 0.2], ['#ffb78c', 0.48], ['#b08ce0', 0.76], ['#788cff', 1]] }, light: { at: [36, 30], stops: [['#fff2dd', 0], ['#ffcf9e', 0.24], ['#f79a5e', 0.56], ['#d9682f', 0.82], ['#b9542a', 1]] } },
  }),
  // a flat disc on a dial; her voice is the dial, which grows thicker
  dial: { seat: 246, holds: { at: [-52, -128, 150, 34, 90].map((a) => on(232, 1.5, a)), calls: 'ring', kinds: {
    ...KINDS, now: { across: 9, show: 1, line: 1.5, breathes: [0.65, 1, 3.2] }, waiting: { across: 7, show: 0.55, line: 1.5 }, ready: { across: 13, show: 1, band: [4, { dark: 0.16, light: 0.14 }] },
  } }, parts: [
    { id: 'shadow', across: 112, at: [0, 14], soft: 17, page: true, show: same(0.45), paint: both('#0071e3') },
    { id: 'dial', kind: 'ring', across: 232, line: 1.5, page: true, show: same(1), paint: { dark: CLEAN.dark.lightTrack, light: CLEAN.light.lightTrack } },
    { id: 'voice', kind: 'ring', across: 233.5, line: 3, page: true, voice: true, follows: 'outer', show: same(0.55), paint: { dark: CLEAN.dark.lightRing, light: CLEAN.light.lightRing } },
    { id: 'seat dial', kind: 'ring', across: 240, line: 12, seat: true, show: same(0.3), follows: 'outer', brightens: 1, paint: { dark: CLEAN.dark.lightRing, light: CLEAN.light.lightRing } },
    { id: 'seat voice', kind: 'ring', across: 217, line: 9, seat: true, voice: true, follows: 'outer', show: same(0.75), paint: { dark: CLEAN.dark.lightRing, light: CLEAN.light.lightRing } },
    { id: 'disc', across: 132, show: same(1), follows: 'centre', swells: 0.08,
      paint: { dark: { at: [34, 28], stops: [['#8cc6ff', 0], ['#3b9cff', 0.6], ['#1f6fc4', 1]] }, light: { at: [34, 28], stops: [['#5aabff', 0], ['#0071e3', 0.62], ['#005bb8', 1]] } } },
  ] },
  // a sphere of ice with two rings
  ice: { seat: 208, holds: { at: ANGLES.map((a, i) => (i % 2 ? on(216, 1.5, a) : on(284, 1, a, 0.07))), round: 120, calls: 'ring', kinds: KINDS }, parts: [
    { id: 'aura', across: 380, page: true, show: same(0.85), follows: 'outer', brightens: 0.18, swells: 0.08,
      paint: { dark: { stops: [['rgba(59,140,255,.36)', 0], ['rgba(59,140,255,.12)', 0.38], ['rgba(59,140,255,0)', 0.68]] }, light: { stops: [['rgba(0,113,227,.24)', 0], ['rgba(0,113,227,.09)', 0.4], ['rgba(0,113,227,0)', 0.68]] } } },
    { id: 'violet', across: 260, at: [48, 44], page: true, show: same(1), follows: 'outer', drift: [26, 18, 9],
      paint: { dark: { stops: [['rgba(124,92,255,.26)', 0], ['rgba(124,92,255,0)', 0.66]] }, light: { stops: [['rgba(110,90,240,.14)', 0], ['rgba(110,90,240,0)', 0.66]] } } },
    { id: 'ring 1', kind: 'ring', across: 216, line: 1.5, page: true, show: { dark: 0.46, light: 0.42 }, follows: 'outer', paint: { dark: '#8cc6ff', light: '#0064dc' } },
    { id: 'ring 2', kind: 'ring', across: 284, line: 1, page: true, show: { dark: 0.22, light: 0.2 }, follows: 'outer', swells: 0.07, paint: { dark: '#8cc6ff', light: '#0064dc' } },
    { id: 'seat ring', kind: 'ring', across: 198, line: 7, seat: true, show: { dark: 0.4, light: 0.34 }, follows: 'outer', swells: 0.07, paint: { dark: '#8cc6ff', light: '#0064dc' } },
    { id: 'sphere', across: 150, show: same(1), follows: 'centre',
      paint: { dark: { at: [40, 32], stops: [['#dbe9ff', 0], ['#c5dcff', 0.14], ['#9fcbff', 0.4], ['#3b9cff', 0.74], ['#2a66e0', 1]] }, light: { at: [40, 32], stops: [['#dbe9ff', 0], ['#c5dcff', 0.16], ['#6aa9ff', 0.46], ['#0071e3', 0.8], ['#0756c0', 1]] } } },
    { id: 'voice', across: 150, voice: true, show: same(1), follows: 'centre',
      paint: { dark: { at: [40, 32], stops: [['#ffffff', 0], ['#e2efff', 0.14], ['#9fcbff', 0.4], ['#3b9cff', 0.74], ['#2a66e0', 1]] }, light: { at: [40, 32], stops: [['#ffffff', 0], ['#d4e6ff', 0.16], ['#6aa9ff', 0.46], ['#0071e3', 0.8], ['#0756c0', 1]] } } },
  ] },
  // a panel of lamps; the last row is what she holds
  lamps: { seat: 250, upright: true, holds: { at: [-104, -52, 0, 52, 104].map((x) => [x, 66] as const), corners: 2, empty: { dark: '#3f3f46', light: '#d4d4d8' }, calls: 'glow', kinds: {
    now: { across: 10, show: 0.8, breathes: [0.5, 1, 3.2] }, waiting: { across: 10, show: 0.22 }, ready: { across: 10, show: 1, halo: [5, { dark: 0.55, light: 0 }] }, yes: { across: 10, show: 1, halo: [5, { dark: 0.55, light: 0 }] },
  } }, parts: [
    { id: 'panel', kind: 'box', across: 270, tall: 172, corners: 12, page: true, show: same(1), paint: { dark: ZINC.dark.surface, light: ZINC.light.surface }, rim: { dark: ZINC.dark.line, light: ZINC.light.line } },
    { id: 'hairline', kind: 'box', across: 268, tall: 1, at: [0, 46], page: true, show: same(1), paint: { dark: ZINC.dark.line, light: ZINC.light.line } },
    { id: 'lamps', kind: 'lamps', across: 14, at: [0, -16], grid: [9, 4, 26], wave: [0.12, 0.3, 2], band: 1.2, halo: [5, { dark: 0.5, light: 0 }], page: true, show: same(1), paint: { dark: ZINC.dark.light, light: ZINC.light.light } },
    { id: 'seat lamps', kind: 'lamps', across: 36, grid: [5, 4, 52], wave: [0.35, 0.8, 2], band: 1.2, seat: true, show: same(1), paint: { dark: ZINC.dark.light, light: ZINC.light.light } },
  ] },
  // three rings
  rings: { seat: 250, upright: true, holds: { at: ANGLES.map((a) => on(240, 6, a)), gap: 2, calls: { across: 240, line: 6, paint: { dark: '#3b9cff', light: '#0071e3' } }, kinds: KINDS }, parts: [
    { id: 'aura', across: 440, page: true, show: { dark: 0.8, light: 0 }, follows: 'outer', brightens: 0.4, swells: 0.1,
      paint: { dark: { stops: [['rgba(59,156,255,.18)', 0], ['rgba(100,210,255,.07)', 0.34], ['rgba(191,90,242,.05)', 0.5], ['rgba(191,90,242,0)', 0.68]] }, light: clear } },
    { id: 'track 1', kind: 'ring', across: 240, line: 6, page: true, follows: 'outer', show: { dark: 0.16, light: 0.12 }, paint: { dark: '#3b9cff', light: '#0071e3' } },
    { id: 'track 2', kind: 'ring', across: 184, line: 6, page: true, follows: 'outer', show: { dark: 0.16, light: 0.12 }, paint: { dark: '#64d2ff', light: '#32ade6' } },
    { id: 'track 3', kind: 'ring', across: 128, line: 6, page: true, follows: 'outer', show: { dark: 0.16, light: 0.12 }, paint: { dark: '#bf5af2', light: '#af52de' } },
    { id: 'arc 1', kind: 'arc', across: 240, line: 6, page: true, turns: 24, length: [0.25, 0.75], show: same(1), follows: 'outer', paint: { dark: '#3b9cff', light: '#0071e3' } },
    { id: 'arc 2', kind: 'arc', across: 184, line: 6, page: true, turns: -18, length: [0.25, 0.75], show: same(1), follows: 'outer', paint: { dark: '#64d2ff', light: '#32ade6' } },
    { id: 'arc 3', kind: 'arc', across: 128, line: 6, page: true, turns: 30, length: [0.25, 0.75], show: same(1), follows: 'centre', paint: { dark: '#bf5af2', light: '#af52de' } },
    { id: 'seat track', kind: 'ring', across: 240, line: 14, seat: true, show: same(0.22), follows: 'outer', paint: { dark: '#3b9cff', light: '#0071e3' } },
    { id: 'seat arc', kind: 'arc', across: 240, line: 14, seat: true, turns: 24, length: [0.25, 0.75], show: same(1), follows: 'outer', paint: { dark: '#3b9cff', light: '#0071e3' } },
    { id: 'seat core', across: 70, soft: 12, seat: true, show: same(0.95), follows: 'centre', swells: 0.2, paint: { dark: '#a8d8ff', light: '#5ab0ff' } },
    { id: 'seat voice', across: 58, soft: 10, seat: true, voice: true, show: { dark: 1, light: 0 }, follows: 'centre', swells: 0.35, paint: both('#ffffff') },
    { id: 'seat halo by day', across: 104, soft: 14, seat: true, voice: true, show: { dark: 0, light: 0.9 }, follows: 'centre', swells: 0.2, paint: both('#5ab0ff') },
    { id: 'seat voice by day', across: 50, soft: 7, seat: true, voice: true, show: { dark: 0, light: 1 }, follows: 'centre', swells: 0.3, paint: both('#ffffff') },
    { id: 'core', across: 30, soft: 8, page: true, show: { dark: 0.95, light: 0.95 }, follows: 'centre', swells: 0.2, paint: { dark: '#a8d8ff', light: '#5ab0ff' } },
    { id: 'voice', across: 28, soft: 7, page: true, voice: true, show: { dark: 1, light: 0 }, follows: 'centre', swells: 0.35, paint: { dark: '#ffffff', light: '#ffffff' } },
    { id: 'halo by day', across: 46, soft: 10, page: true, voice: true, show: { dark: 0, light: 0.9 }, follows: 'centre', swells: 0.3, paint: { dark: '#5ab0ff', light: '#5ab0ff' } },
    { id: 'voice by day', across: 22, soft: 4, page: true, voice: true, show: { dark: 0, light: 1 }, follows: 'centre', swells: 0.4, paint: { dark: '#ffffff', light: '#ffffff' } },
  ] },
  // a soft living shape
  bloom: { seat: 176, holds: { at: FIVE, petal: [0.675, 62, 58, 53, 38], calls: 'bounce', kinds: {
    now: { across: 36, show: 0.7, breathes: [0.65, 1, 3.2] }, waiting: { across: 32, show: 0.34 }, ready: { across: 44.8, show: 1 }, yes: { across: 36, show: 1 },
  } }, parts: [
    { id: 'aura', across: 276, page: true, show: { dark: 0.8, light: 1 }, follows: 'outer', swells: 0.08, drift: [5, 4, 14],
      paint: { dark: { stops: [['rgba(255,143,171,.26)', 0], ['rgba(255,140,150,.11)', 0.5], ['rgba(255,140,150,0)', 0.7]] }, light: { stops: [['rgba(255,143,171,.30)', 0], ['rgba(255,184,107,.16)', 0.54], ['rgba(255,184,107,0)', 0.7]] } } },
    { id: 'shadow', across: 136, at: [0, 24], soft: 25, page: true, show: { dark: 0.21, light: 0.42 }, follows: 'outer', paint: { dark: '#ff6f91', light: '#ff6f91' } },
    { id: 'body', kind: 'shape', across: 164, show: same(1), follows: 'outer', touches: [55, 54, 46, 47], becomes: [46, 46, 55, 54], every: 11,
      paint: { dark: { at: [32, 28], stops: [['#ffd6e0', 0], ['#ff8fab', 0.4], ['#e85a80', 0.78], ['#f08a6a', 1]] }, light: { at: [32, 28], stops: [['#ffd6e0', 0], ['#ff8fab', 0.38], ['#ff6f91', 0.72], ['#ffa77a', 1]] } } },
    { id: 'voice', kind: 'shape', across: 164, voice: true, show: same(1), follows: 'centre', touches: [55, 54, 46, 47], becomes: [46, 46, 55, 54], every: 11,
      paint: { dark: { at: [34, 30], stops: [['#fff8fa', 0], ['#ffeaf0', 0.18], ['#ffa3ba', 0.44], ['#ec6388', 0.8], ['#f08a6a', 1]] }, light: { at: [34, 30], stops: [['#fffafb', 0], ['#ffeef3', 0.18], ['#ffa6bd', 0.44], ['#ff7898', 0.78], ['#ffa77a', 1]] } } },
  ] },
  // a moon; her seven stars keep clear of the five that she holds
  moon: { seat: 172, calm: true, holds: { at: [[136, -124], [112, -106], [84, -96], [96, -48], [70, -38]], calls: 'ring', kinds: { ...KINDS, ready: { across: 8, show: 1, halo: [6, same(0.8)], glint: 34 } } }, parts: [
    { id: 'halo', across: 330, page: true, show: same(0.8), follows: 'outer', brightens: 0.25, swells: 0.28, paint: both({ stops: [['rgba(185,167,255,.22)', 0], ['rgba(185,167,255,.08)', 0.42], ['rgba(185,167,255,0)', 0.68]] }) },
    { id: 'shine', across: 138, soft: 22, show: { dark: 0.3, light: 0 }, follows: 'outer', brightens: 0.8, swells: 0.12, paint: both('#dccdff') },
    { id: 'shadow', across: 138, at: [0, 10], soft: 18, show: { dark: 0, light: 0.26 }, paint: both('#6e52e6') },
    ...([[-138, -118, 3, 5.2, 0], [154, -14, 2, 6.4, 0.4], [146, 54, 3, 7, 0.7], [-120, 82, 2, 5.8, 0.2], [-60, -150, 2, 6.8, 0.55], [60, 140, 2, 7.6, 0.35], [-160, -10, 2, 8, 0.85]] as const).map(([x, y, across, s, from]): Part => (
      { id: `star ${x}`, across, at: [x, y], page: true, show: { dark: 0.5, light: 0.38 }, fades: [0.15, s, from], paint: { dark: '#fff8ec', light: '#7b5cf0' } })),
    { id: 'moon', across: 138, show: same(1), follows: 'centre',
      paint: { dark: { at: [38, 34], stops: [['#f3e6f2', 0], ['#ecdcee', 0.3], ['#d3c3fb', 0.74], ['#b9a7ff', 1]] }, light: { at: [38, 34], stops: [['#f1e6f4', 0], ['#eadcf0', 0.3], ['#c9b8ff', 0.78], ['#a48cf5', 1]] } } },
    { id: 'voice', across: 138, voice: true, show: same(1), follows: 'centre',
      paint: { dark: { at: [38, 34], stops: [['#fffaf0', 0], ['#fbeedd', 0.3], ['#dccdff', 0.74], ['#b9a7ff', 1]] }, light: { at: [38, 34], stops: [['#fffaf0', 0], ['#f6e8dc', 0.3], ['#c9b8ff', 0.78], ['#a48cf5', 1]] } } },
  ] },
} as const satisfies Record<string, Body>;
export type BodyId = keyof typeof BODIES;
