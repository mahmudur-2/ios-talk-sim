// A picture of hers, or the thing itself drawn small, as large as a screen asks for. Who draws it is the start file's matter: the app fetches it
// from home, the mockup draws it. Until it is there its place is soft.
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import { useGlass } from './here.ts';
import { useLook } from './look.tsx';

export function Picture({ name, width, height, label, corners, style }: { name: string; width: number; height: number; label?: string; corners?: number; style?: StyleProp<ViewStyle> }) {
  const { phone } = useGlass(), { c, shape } = useLook();
  return <View accessible={!!label} accessibilityRole="image" accessibilityLabel={label} style={[{ width, height, overflow: 'hidden', borderRadius: corners ?? Math.min(shape.block, height / 4), backgroundColor: c.soft }, style]}>{phone.picture?.(name, width, height)}</View>;
}
