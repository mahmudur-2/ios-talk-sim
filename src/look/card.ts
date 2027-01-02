// Her card on his lock screen and her light in the black pill at the top, while they talk, as data for the part of the app that iOS draws by itself (plugins/card, Swift). It reads no TypeScript, so
// this file gives it what it needs from the same lists that the app's own light is drawn from (bodies.ts): plugins/card/Wears.swift holds it, and card.test.ts fails where the two are not the same.
// A card is a still picture that moves for at most two seconds at each change. One idea: light goes into her while she listens, and out of her while she speaks.
import { softDisc } from '../glass/light/paint.ts';
import { BODIES } from './bodies.ts';
import type { Body, Paint, Part } from './bodies.ts';
import { DRESS } from './dress.ts';
import { card } from './measures.ts';
import { THEME_IDS } from './themes.ts';
import type { ThemeId } from './themes.ts';

// ground: one dark fill in both modes, and its direction (1: from corner to corner, 0: downward); out: the light that goes out of her while she speaks, to the left and to the right, and how strong, or
// the tone to which the whole ground rises; ring: what closes into her while she listens
export type Wear = { ground: readonly [string, string, 0 | 1]; edge?: string; out: readonly [string, string, number] | string | null; ring: 'soft' | 'line' | 'arc' | 'shape' | 'stars' | 'lamps'; ringColour: string };
export const WEARS: Record<ThemeId, Wear> = {
  nightblue: { ground: ['#0a1226', '#100d26', 1], out: ['#3b9cff', '#8070ff', 1], ring: 'soft', ringColour: '#8cc6ff' },
  clean: { ground: ['#111b2c', '#111b2c', 0], out: '#18325e', ring: 'line', ringColour: '#8cc6ff' },
  peach: { ground: ['#1c120d', '#14101f', 1], out: ['#ffb78c', '#788cff', 1], ring: 'soft', ringColour: '#ffb78c' },
  bluehour: { ground: ['#141d45', '#0a0e24', 0], out: ['#3b8cff', '#7c5cff', 1], ring: 'line', ringColour: '#8cc6ff' },
  zinc: { ground: ['#0c0c0f', '#0c0c0f', 0], edge: 'rgba(255,255,255,.10)', out: null, ring: 'lamps', ringColour: '#5ad1f5' },
  orbit: { ground: ['#000000', '#000000', 0], out: ['#3b9cff', '#bf5af2', 0.6], ring: 'arc', ringColour: '#64d2ff' },
  bloom: { ground: ['#2c1a24', '#2a1a1c', 1], out: ['#ff8fab', '#ffb86b', 1], ring: 'shape', ringColour: '#ff8fab' },
  dusk: { ground: ['#140f2a', '#231838', 0], out: ['#b9a7ff', '#ffaa96', 1], ring: 'stars', ringColour: '#fff8ec' },
};

const no = (x: number) => +x.toFixed(4);
// red, green, blue, how see-through: each 0 to 1
export const rgba = (c: string): number[] => { const m = /rgba?\(([^)]+)\)/.exec(c), v = m ? m[1].split(',').map(Number) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return [v[0] / 255, v[1] / 255, v[2] / 255, v[3] ?? 1].map(no); };

// one part of her light, as iOS draws it on a stage of 340. a: across; x, y: from its middle; s: its colours from a centre outward, each with its place; c: that centre; r: how far the last one reaches;
// o: how visible; v: only her voice shows it; b, w: so much brighter and larger at full loudness; add: its light adds to the light under it; line: how thick; len: an arc's part of a turn, at rest and at
// full loudness; t: where a shape touches its box
export type Layer = { k: 'disc' | 'ring' | 'arc' | 'shape'; a: number; x?: number; y?: number; s: number[][]; c?: number[]; r?: number; o: number; v?: true; b?: number; w?: number; add?: true; line?: number; len?: readonly number[]; t?: readonly number[] };
const fillOf = (p: Paint, across: number): Pick<Layer, 's' | 'c' | 'r'> => {
  if (typeof p === 'string') return { s: [[...rgba(p), 0]] };
  const [cx, cy] = p.at ?? [50, 50], far = (k: number) => Math.max(k, 100 - k) / 100;                 // a gradient of the web ends at the corner of its box that lies farthest away
  return { s: p.stops.map(([c, at]) => [...rgba(c), at]), c: [cx / 100, cy / 100], r: no(across * Math.hypot(far(cx), far(cy))) };
};
const cssStops = (css: string) => [...css.matchAll(/(rgba\([^)]+\)) ([\d.]+)%/g)].map(([, c, at]) => [...rgba(c), no(+at / 100)]);
function layerOf(p: Part): Layer | null {
  if (p.kind === 'box' || p.kind === 'lamps' || !(p.show.dark > 0)) return null;
  const paint = p.paint.dark, soft = p.soft && typeof paint === 'string' ? softDisc(p.across, p.soft, paint) : null, across = soft?.across ?? p.across;
  return {
    k: p.kind ?? 'disc', a: no(across), ...(p.at?.[0] ? { x: p.at[0] } : {}), ...(p.at?.[1] || p.drift ? { y: no((p.at?.[1] ?? 0) + (p.drift?.[1] ?? 0)) } : {}),
    ...(soft ? { s: cssStops(soft.css), c: [0.5, 0.5], r: no(across / 2) } : fillOf(paint, p.across)), o: no(p.fades ? p.fades[0] + (p.show.dark - p.fades[0]) * (0.5 + 0.5 * Math.cos(2 * Math.PI * p.fades[2])) : p.show.dark),
    ...(p.voice ? { v: true as const } : {}), ...(p.brightens ? { b: p.brightens } : {}), ...(p.swells ? { w: p.swells } : {}), ...(p.adds ? { add: true as const } : {}), ...(p.line ? { line: p.line } : {}), ...(p.length ? { len: p.length } : {}), ...(p.touches ? { t: p.touches } : {}),
  };
}
export const looksOf = () => Object.fromEntries(THEME_IDS.map((id) => {
  const w = WEARS[id], b: Body = BODIES[DRESS[id].body], of = (small: boolean) => b.parts.filter((p) => (small ? !p.page && !p.bar : !p.seat)).flatMap((p) => layerOf(p) ?? []);
  const lamp = (across: number, soft: number, paint: string, more: Partial<Part>) => layerOf({ id: '', across, soft, paint: { dark: paint, light: paint }, show: { dark: 1, light: 1 }, ...more })!;      // her panel of lamps in the black pill: one lamp
  return [id, {
    ground: [rgba(w.ground[0]), rgba(w.ground[1])], corner: w.ground[2] === 1, ...(w.edge ? { edge: rgba(w.edge) } : {}), ...(typeof w.out === 'string' ? { tone: rgba(w.out) } : w.out ? { out: [rgba(w.out[0]), rgba(w.out[1])], strong: w.out[2] } : {}), ring: w.ring, ringColour: rgba(w.ringColour),
    seat: b.seat, upright: !!b.upright, page: of(false), small: w.ring === 'lamps' ? [lamp(150, 24, w.ringColour, {}), lamp(90, 14, '#ffffff', { voice: true })] : of(true), ...(w.ring === 'shape' ? { shape: BODIES.bloom.parts[2].touches } : {}),
  }];
}));
const { side: _side, above: _above, ring, lamps, ...sizes } = card;
export const SIZES = { talks: sizes.talks, talkBox: sizes.talkBox, gathered: sizes.gathered, muted: sizes.muted, mute: sizes.mute, sign: sizes.sign, spill: sizes.spill, ring, lamps };
export const wearsSwift = () => `// Made from src/look/card.ts, src/look/bodies.ts and src/look/measures.ts by \`node src/look/card.test.ts --write\`: change nothing here.\nlet HER_LOOKS = #"""\n${JSON.stringify({ sizes: SIZES, looks: looksOf() })}\n"""#\n`;
