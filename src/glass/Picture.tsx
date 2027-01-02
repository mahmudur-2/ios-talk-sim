// A picture of hers, or the thing itself drawn small, as large as a screen asks for. Who draws it is the start file's matter: the app fetches it
// from home, the mockup draws it. Until it is there its place is soft, and then it fades in. whole: how high all of it is, where its place shows only its upper part.
import { useEffect, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { page } from '../look/measures.ts';
import { useGlass, useHer } from './here.ts';
import { useLook } from './look.tsx';
import { appear } from './move.ts';

export function Picture({ name, width, height, whole = height, label, corners, style }: { name: string; width: number; height: number; whole?: number; label?: string; corners?: number; style?: StyleProp<ViewStyle> }) {
  const { phone } = useGlass(), { c, shape } = useLook(), { is, late } = useFile(name), drawn = is ? phone.picture?.(is, width, Math.max(height, whole)) : null;
  return <View accessible={!!label} accessibilityRole="image" accessibilityLabel={label} style={[{ width, height, overflow: 'hidden', borderRadius: corners ?? Math.min(shape.block, height / 4), backgroundColor: c.soft }, style]}>{late && drawn ? <Animated.View style={appear(page.comesMs)}>{drawn}</Animated.View> : drawn}</View>;
}

// what a name in a thing stands for (Her.file). is: undefined while it is on its way, null when it did not come; late: it was not here yet when he came; again: ask once more
export function useFile(name: string): { is: string | null | undefined; late: boolean; again: () => void } {
  const { her } = useHer(), ask = () => her.file?.(name) ?? name, [n, setN] = useState(0);
  const [got, setGot] = useState<{ name: string; is: string | null | undefined; late: boolean }>(() => { const f = ask(); return { name, is: typeof f === 'string' ? f : undefined, late: false }; });
  useEffect(() => {
    const f = ask();
    if (typeof f === 'string') { setGot((was) => (was.name === name && was.is === f ? was : { name, is: f, late: false })); return; }
    let on = true;
    setGot((was) => (was.name === name && was.is === undefined ? was : { name, is: undefined, late: true }));
    void f.then((is) => { if (on) setGot({ name, is, late: true }); });
    return () => { on = false; };
  }, [her, name, n]);
  return { ...(got.name === name ? got : { is: undefined, late: true }), again: () => setN(n + 1) };
}
