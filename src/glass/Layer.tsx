// What a pull opens on Home: it fades in under her small light, on the page's own ground, and fades away when it is folded.
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { page } from '../look/measures.ts';
import { useGlass } from './here.ts';
import { appear, vanish } from './move.ts';

export function Layer({ children, testID }: { children: ReactNode; testID?: string }) {
  const open = useGlass().over !== null;
  return <Animated.View testID={testID} pointerEvents={open ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, open ? appear(page.comesMs, 60) : vanish(page.foldsMs)]}><View style={[StyleSheet.absoluteFill, { top: page.earlier } as ViewStyle]}>{children}</View></Animated.View>;
}
