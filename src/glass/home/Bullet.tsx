// A thing she holds, as the point before its line: in its tint, and in the shape that her light gives it (a petal, a lamp, a bead).
import { View } from 'react-native';
import type { Five } from '../../contract/things.ts';
import { BODIES } from '../../look/bodies.ts';
import type { Body } from '../../look/bodies.ts';
import { holds } from '../../look/measures.ts';
import { useLook } from '../look.tsx';

export function Bullet({ tint, size }: { tint: Five; size: number }) {
  const { d, mode } = useLook(), { petal, corners } = (BODIES[d.body] as Body).holds, colour = d.points[mode][tint - 1], [wide, high] = holds.petal;
  if (petal) return <View style={{ width: size, height: (size * high) / wide, backgroundColor: colour, borderTopLeftRadius: size, borderBottomRightRadius: size, borderTopRightRadius: size / 4, borderBottomLeftRadius: size / 4 }} />;
  return <View style={{ width: size, height: size, borderRadius: corners ?? size / 2, backgroundColor: colour }} />;
}
