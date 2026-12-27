// A block in the look's own material: what stands out from a page. Orbit has none; there it is two lines on the ground.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { think } from '../../look/measures.ts';
import { useLook } from '../look.tsx';

// children get what the block takes of their width
export function Block({ children }: { children: (inset: number) => ReactNode }) {
  const l = useLook(), lines = !l.shape.block;
  return (
    <View style={lines ? { paddingVertical: think.block, borderTopWidth: 1, borderBottomWidth: 1, borderColor: l.c.line }
      : { padding: think.block, borderRadius: l.shape.block, borderWidth: 1, borderColor: l.d.rim[l.mode], backgroundColor: l.ground, boxShadow: l.d.shadow[l.mode] ?? undefined }}>{children(lines ? 0 : 2 * think.block + 2)}</View>
  );
}
