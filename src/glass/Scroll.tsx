// A list inside its own area: it scrolls with momentum, shows no bar, and fades into its ground at an edge behind which there is more.
import { useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { GestureResponderEvent, StyleProp, ViewStyle } from 'react-native';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedRef, useAnimatedStyle, useScrollOffset, useSharedValue } from 'react-native-reanimated';
import { page } from '../look/measures.ts';
import { edgeOf } from './edge.ts';
import type { Edge } from './edge.ts';
import { thin } from './light/paint.ts';

// fromEnd: it opens at its end and stays there when it grows (the talk); older lines that come in front leave the line he reads where it is. onStart: its first line came near. onPast: a finger pulled it 56 px past its start or its
// end, where the list stood when it came. foot: no fade at the lower edge, because the bar has its own. follow: what opens at its end stays in view while it grows. turn: what the list shows now; when that is another thing, it begins at its start again
type Props = { ground: string; children: ReactNode; style?: StyleProp<ViewStyle>; inner?: StyleProp<ViewStyle>; fromEnd?: boolean; foot?: boolean; follow?: boolean; turn?: string | null; onStart?: () => void; onPast?: (edge: Edge) => void; testID?: string };
// for a view inside whose strokes are its own (a box he moves, a paper he draws on). An iPhone leaves them to it; a browser has to be told that they are no pull of the list
export const OWN_STROKES = Platform.OS === 'web' ? { onTouchStart: (e: GestureResponderEvent) => e.stopPropagation() } : null;
export function Scroll({ ground, children, style, inner, fromEnd, foot, follow, turn, onStart, onPast, testID }: Props) {
  const list = useAnimatedRef<Animated.ScrollView>(), top = useScrollOffset(list), box = useSharedValue(0), whole = useSharedValue(0), last = useRef({ box: 0, whole: 0 }), stood = useRef(0), finger = useRef<{ x: number; y: number } | null>(null);
  const above = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, top.value / page.fade)) }));
  const below = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (whole.value - box.value - top.value) / page.fade)) }));
  const settle = useCallback(() => { if (fromEnd && last.current.box) list.current?.scrollToEnd({ animated: false }); }, [fromEnd, list]);
  // it grew. He reads its end, or it has just opened: on to the end. Else it grew in front of him, and a browser has to be told to stay (an iPhone does so by itself)
  const grew = (h: number) => {
    const { box: high, whole: was } = last.current, y = top.value;
    whole.value = last.current.whole = h;
    if (follow && h > was) list.current?.scrollToEnd({ animated: false });
    if (!fromEnd || h <= was) return;
    if (!was || y > was - high - page.pull) settle(); else if (Platform.OS === 'web') list.current?.scrollTo({ y: y + h - was, animated: false });
  };
  const turned = useRef(turn);
  useEffect(() => { if (turned.current === turn) return; turned.current = turn; list.current?.scrollTo({ y: 0, animated: false }); }, [turn, list]);
  const rest = () => Math.max(0, last.current.whole - last.current.box);                                 // how far it can scroll
  // an iPhone lets the list itself go past its edge, at about half the finger's way; a browser does not, so there the finger is followed. More across
  // than down is no pull (it is the slide of his yes), and two fingers are none
  const pulled = (past: number, least: number) => { const edge = edgeOf(stood.current, rest(), past, least); if (edge) onPast?.(edge); };
  const follows = onPast && Platform.OS === 'web' ? {
    onTouchStart: (e: GestureResponderEvent) => { const all = e.nativeEvent.touches; stood.current = top.value; finger.current = all.length > 1 ? null : { x: all[0].pageX, y: all[0].pageY }; },
    onTouchEnd: (e: GestureResponderEvent) => { const f = finger.current, t = e.nativeEvent.changedTouches[0], way = f ? t.pageY - f.y : 0; finger.current = null; if (f && Math.abs(way) > Math.abs(t.pageX - f.x)) pulled(way, page.pull); },
  } : null;
  const fade = (to: 'top' | 'bottom') => ({ backgroundImage: `linear-gradient(to ${to}, ${thin(ground, 0)}, ${ground})` }) as ViewStyle;
  return (
    <View style={[styles.area, style]}>
      <Animated.ScrollView ref={list} testID={testID} style={styles.area} contentContainerStyle={inner} showsVerticalScrollIndicator={false} bounces={!!onPast} alwaysBounceVertical={!!onPast} overScrollMode="never" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets scrollEventThrottle={16}
        onLayout={(e) => { box.value = last.current.box = e.nativeEvent.layout.height; settle(); }}
        onContentSizeChange={(_w, h) => grew(h)} maintainVisibleContentPosition={fromEnd ? { minIndexForVisible: 0 } : undefined}
        onScrollBeginDrag={(e) => { stood.current = e.nativeEvent.contentOffset.y; }}
        onScrollEndDrag={onStart || onPast ? (e) => { const { y } = e.nativeEvent.contentOffset; if (y < 200) onStart?.(); pulled(y < 0 ? -y : Math.min(0, rest() - y), page.pull / 2); } : undefined} {...follows}>
        {children}
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[styles.edge, { top: 0 }, fade('top'), above]} />
      {foot ? null : <Animated.View pointerEvents="none" style={[styles.edge, { bottom: 0 }, fade('bottom'), below]} />}
    </View>
  );
}
const styles = StyleSheet.create({ area: { flexGrow: 1, flexShrink: 1 }, edge: { position: 'absolute', left: 0, right: 0, height: page.fade } });
