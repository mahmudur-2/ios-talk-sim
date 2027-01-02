// The movements that every part of the glass shares. Each comes from the look's own tokens (themes.ts); the numbers stand in measures.ts.
import { Easing, withSpring, withTiming } from 'react-native-reanimated';
import { page } from '../look/measures.ts';
import type { Motion } from '../look/themes.ts';

// a movement of the look. A springy one is damped so far that a long way swings at most 12 px past its end
export const run = (to: number, m: Motion, far: number, still = false, then?: (finished?: boolean) => void) => {
  'worklet';
  if (still) return withTiming(to, { duration: page.stillMs }, then);
  if (m.type === 'timing') return withTiming(to, { duration: m.duration, easing: Easing.bezier(...m.bezier) }, then);
  const most = Math.min(0.99, page.swing / Math.max(page.swing, far)), l = Math.log(most), least = -l / Math.sqrt(Math.PI ** 2 + l ** 2), whole = 2 * Math.sqrt(m.stiffness * m.mass);
  return withSpring(to, { mass: m.mass, stiffness: m.stiffness, damping: Math.max(m.damping, least * whole) }, then);
};
const both = 'both' as const;
export const appear = (ms: number, delay = 0) => ({ animationName: { from: { opacity: 0 }, to: { opacity: 1 } }, animationDuration: ms, animationDelay: delay, animationFillMode: both });
export const vanish = (ms: number) => ({ animationName: { from: { opacity: 1 }, to: { opacity: 0 } }, animationDuration: ms, animationFillMode: both });
// something that fades in while it rises: a line of what she holds, a word of hers, his line once she has heard it
export const rise = (px: number, ms: number, delay = 0) => ({ animationName: { from: { opacity: 0, transform: [{ translateY: px }] }, to: { opacity: 1, transform: [{ translateY: 0 }] } }, animationDuration: ms, animationDelay: delay, animationFillMode: both });
// a word of hers: it shows as far as the look lets a waiting word show, and is there when the next one comes
export const word = (ahead: number, delay: number) => ({ animationName: { from: { opacity: 0, transform: [{ translateY: page.wordRise }] }, '36%': { opacity: ahead }, to: { opacity: 1, transform: [{ translateY: 0 }] } }, animationDuration: page.wordMs, animationDelay: delay, animationFillMode: both, animationTimingFunction: 'ease-out' as const });
export const turns = (from: string, to: string, delay: number) => ({ animationName: { from: { color: from }, to: { color: to } }, animationDuration: page.quickMs, animationDelay: delay, animationFillMode: both });
// a sign that stands for as long as something goes on, and turns; where the phone asks for less movement it breathes
const BREATH = { from: { opacity: 1 }, '50%': { opacity: page.last }, to: { opacity: 1 } }, ROUND = { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } };
export const breathes = (ms: number) => ({ animationName: BREATH, animationDuration: ms, animationIterationCount: 'infinite' as const, animationTimingFunction: 'ease-in-out' as const });
export const spins = (ms: number, still: boolean) => ({ animationName: still ? BREATH : ROUND, animationDuration: still ? 2 * ms : ms, animationIterationCount: 'infinite' as const, animationTimingFunction: still ? ('ease-in-out' as const) : ('linear' as const) });
// pages change with the bubble: the new one comes from the side it runs to, the old one goes the other way. No screen slides as a whole
export const comes = (side: number, still: boolean) => ({ animationName: { from: { opacity: 0, transform: [{ translateX: still ? 0 : page.shift * side }] }, to: { opacity: 1, transform: [{ translateX: 0 }] } }, animationDuration: page.comesMs, animationFillMode: both });
export const leaves = (side: number, still: boolean) => ({ animationName: { from: { opacity: 1, transform: [{ translateX: 0 }] }, to: { opacity: 0, transform: [{ translateX: still ? 0 : -page.shift * side }] } }, animationDuration: page.leavesMs, animationFillMode: both });
