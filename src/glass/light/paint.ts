// A part's colour as React Native and the browser both read it: the words of a CSS radial gradient. An iPhone's React Native cannot blur a
// shape, so a soft edge is drawn as what that blur would have given: the exact fade of a disc that was blurred.
import type { Paint } from '../../look/bodies.ts';

export const cssOf = (p: Paint) => typeof p === 'string' ? p
  : `radial-gradient(circle at ${p.at ? `${p.at[0]}% ${p.at[1]}%` : '50% 50%'}, ${p.stops.map(([c, at]) => `${c} ${100 * at}%`).join(', ')})`;

// e^-x times the Bessel function I0(x) (Abramowitz and Stegun 9.8.1, 9.8.2)
function bessel(x: number) {
  if (x < 3.75) { const t = (x / 3.75) ** 2; return Math.exp(-x) * (1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813)))))); }
  const t = 3.75 / x;
  return (0.39894228 + t * (0.01328592 + t * (0.00225319 + t * (-0.00157565 + t * (0.00916281 + t * (-0.02057706 + t * (0.02635537 + t * (-0.01647633 + t * 0.00392377)))))))) / Math.sqrt(x);
}
// how much of a disc of radius r is left at a distance d from its centre after a blur of s px
export function faded(d: number, r: number, s: number) {
  const n = 80, h = r / n;
  let sum = 0;
  for (let i = 0; i < n; i++) { const q = (i + 0.5) * h; sum += (q / (s * s)) * Math.exp(-((d - q) ** 2) / (2 * s * s)) * bessel((d * q) / (s * s)) * h; }
  return sum;
}
// a disc that is `across` wide with an edge that is `soft`: how wide it is drawn, and its colour
export function softDisc(across: number, soft: number, colour: string) {
  const r = across / 2, reach = r + 2.6 * soft, steps = 14;
  const rgb = parts(colour).slice(0, 3).join(',');
  const stops = Array.from({ length: steps + 1 }, (_, i) => `rgba(${rgb},${(i === steps ? 0 : faded((reach * i) / steps, r, soft)).toFixed(4)}) ${((100 * i) / steps).toFixed(2)}%`);
  return { across: 2 * reach, css: `radial-gradient(circle closest-side at 50% 50%, ${stops.join(', ')})` };
}

const parts = (c: string) => { const m = /rgba?\(([^)]+)\)/.exec(c); return m ? m[1].split(',').map(Number) : [...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), 1]; };
// a colour between two (k 0: the first, 1: the second)
export const between = (from: string, to: string, k: number) => { const a = parts(from), b = parts(to); return `rgba(${[0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)).join(',')},${(a[3] ?? 1) + ((b[3] ?? 1) - (a[3] ?? 1)) * k})`; };
// a see-through colour laid on a solid one, as one solid colour
export const over = (top: string, ground: string) => { const [r, g, b, a = 1] = parts(top), u = parts(ground); return `rgb(${[r, g, b].map((v, i) => Math.round(v * a + u[i] * (1 - a))).join(',')})`; };
// a part's colour pulled halfway to another
const halfway = (c: string, to: string) => { const [r, g, b, a = 1] = parts(c), u = parts(to); return `rgba(${[r, g, b].map((v, i) => Math.round((v + u[i]) / 2)).join(',')},${a})`; };
export const washed = (p: Paint, to: string): Paint => (typeof p === 'string' ? halfway(p, to) : { ...p, stops: p.stops.map(([c, at]) => [halfway(c, to), at] as const) });
export const thin = (c: string, a: number) => { const [r, g, b, own = 1] = parts(c); return `rgba(${r},${g},${b},${+(own * a).toFixed(3)})`; };
