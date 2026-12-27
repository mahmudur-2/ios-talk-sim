// The way of the one point that travels (Fly.tsx): from one place to another in a slight arc that bows upward, k from 0 to 1. A springy look runs
// a little past 1; the bow ends where the way does.
import { fly } from '../look/measures.ts';

export function arc(ax: number, ay: number, bx: number, by: number, k: number): readonly [x: number, y: number] {
  'worklet';
  const dx = bx - ax, dy = by - ay, far = Math.hypot(dx, dy), side = dx > 0 ? 1 : -1, bow = far ? (Math.min(fly.most, far * fly.bow) * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) * side) / far : 0;
  return [ax + dx * k + dy * bow, ay + dy * k - dx * bow];
}
