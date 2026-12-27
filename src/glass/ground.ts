// The page's own colour at a height (0: its upper edge, 1: its lower one), measured in the middle, where a look fills its page with gradients
// (look/dress.ts). What fades into the page (a list's edge, the foot under the bar) needs it, or the fade shows as a band.
import { between, over } from './light/paint.ts';

const hex = (rgb: string) => '#' + rgb.match(/\d+/g)!.map((v) => (+v).toString(16).padStart(2, '0')).join('');
const stopsOf = (s: string) => [...s.matchAll(/(#[0-9a-f]{6}|rgba?.[^)]*\))\s*(-?[\d.]+)?%?/gi)].map(([, c, at], i, all) => ({ c, at: at === undefined ? i / (all.length - 1) : +at / 100 }));

export function groundAt(fill: string | null, page: string, y: number): string {
  let ground = page;
  for (const layer of (fill ?? '').split(/,\s*(?=radial-gradient|linear-gradient)/).filter(Boolean).reverse()) {      // the last one lies lowest
    const round = /radial-gradient\(([\d.]+)% ([\d.]+)% at ([-\d.]+)% ([-\d.]+)%/.exec(layer)?.slice(1).map((v) => +v / 100), stops = stopsOf(layer);
    const t = round ? Math.hypot((0.5 - round[2]) / round[0], (y - round[3]) / round[1]) : y, next = stops.findIndex((s) => s.at >= t), i = next < 0 ? stops.length - 1 : next, b = stops[i], a = stops[Math.max(0, i - 1)];
    ground = hex(over(between(a.c, b.c, next < 0 ? 1 : i ? (t - a.at) / (b.at - a.at) : 0), ground));
  }
  return ground;
}
