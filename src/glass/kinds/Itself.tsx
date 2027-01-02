// The thing itself: a page she made, over the whole screen, as it lies on his PC. It grows out of its picture in the sheet and goes back into it. The picture is the page as it stands on a phone, so
// nothing has to be waited for: the page takes its place once it is drawn, and nobody sees when. Where it does not come, the picture stays and can be read to its end.
// One word leads back, and so does the pull from the left edge that every iPhone has: the page follows the finger. While a talk goes on the bar stands over it (Glass.tsx), and the word over the bar.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Thing } from '../../contract/things.ts';
import { bar, itself, page, press, sheet } from '../../look/measures.ts';
import { THING, WORDS } from '../../look/words.ts';
import { pillBottomOffset } from '../bar/geometry.ts';
import { useGlass } from '../here.ts';
import { thin } from '../light/paint.ts';
import { Press, T, useLook } from '../look.tsx';
import { appear, run } from '../move.ts';
import { Picture, useFile } from '../Picture.tsx';
import { Words } from '../Words.tsx';

// where its picture stands on the screen. null: it has none, and comes up from below
export type From = { x: number; y: number; wide: number; high: number };
export function Itself({ thing: x, file, from, gone }: { thing: Thing; file: string; from: From | null; gone: () => void }) {
  const l = useLook(), { size, phone, over, covers } = useGlass(), { enter, move } = l.t.motion, { still } = l, { is: html, again } = useFile(file), sight = x.kind === 'made' ? x.body.sight : null;
  const wide = size.width, round = l.shape.sheet, high = size.height - size.top + round, small = from ? from.wide / wide : 1, hidden = from ? high - from.high / small : 0;   // its lower corners lie under the screen's edge
  const k = useSharedValue(0), live = useSharedValue(0), [stands, setStands] = useState(false), goes = useRef(false);
  const back = useCallback(() => {
    if (goes.current) return;
    goes.current = true; covers(false);
    live.value = withTiming(0, { duration: page.comesMs });                // he may have read on: what he saw last gives way to the picture on the way
    k.value = run(0, move, high, still, () => { 'worklet'; scheduleOnRN(gone); });
  }, [covers, gone, high, k, live, move, still]);
  useEffect(() => { covers(true); k.value = run(1, enter, high, still, () => { 'worklet'; scheduleOnRN(setStands, true); }); return () => covers(false); }, []);      // the page is made once the picture stands: a movement and a new page in one moment would stutter
  useEffect(() => { if (over === null) back(); }, [over, back]);           // she holds it no more, and the sheet under it falls
  const swipe = Gesture.Pan().activeOffsetX(12).failOffsetY([-24, 24]).onUpdate((e) => { if (!still) k.value = 1 - itself.pulls * Math.min(1, Math.max(0, e.translationX / wide)); })
    .onEnd((e) => { if (e.translationX > page.pull || e.velocityX > sheet.flick) scheduleOnRN(back); else k.value = run(1, move, high, still); });

  const shows = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, k.value)) }));
  const grows = useAnimatedStyle(() => {
    const p = still ? 1 : k.value, left = from ? from.x * (1 - p) : 0, top = from ? (from.y - size.top) * (1 - p) : itself.rises * (1 - p);
    return { opacity: still || !from ? Math.min(1, Math.max(0, k.value)) : 1, transform: [{ translateX: left }, { translateY: top }, { scale: small + (1 - small) * p }] };
  });
  // in the sheet only its upper part shows: the edge that cuts it goes down, and what it holds stands still in it
  const cuts = useAnimatedStyle(() => ({ transform: [{ translateY: still ? 0 : -hidden * (1 - k.value) }] })), rests = useAnimatedStyle(() => ({ transform: [{ translateY: still ? 0 : hidden * (1 - k.value) }] }));
  const lives = useAnimatedStyle(() => ({ opacity: live.value })), under = useAnimatedStyle(() => ({ opacity: live.value < 1 ? 1 : 0 }));       // once the page stands nothing lies under it: a page need not have a ground of its own

  const low = pillBottomOffset(size.safe, bar.bottomTuck, bar.bottomMin), up = size.foot ? size.foot - low : 0, pill = [styles.pill, { backgroundColor: l.ground, borderColor: l.d.rim[l.mode], boxShadow: l.d.shadow[l.mode] ?? undefined }];
  return (
    <View testID="itself" accessibilityViewIsModal onAccessibilityEscape={back} style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: l.c.page }, shows]} />
      <Animated.View style={[styles.at, { top: size.top, width: wide, height: high }, grows]}>
        <Animated.View style={[styles.cut, { borderRadius: round }, cuts]}>
          <Animated.View style={[styles.cut, { borderRadius: round, backgroundColor: from ? undefined : l.ground }, rests]}>
            {sight ? (
              <Animated.View style={[styles.cut, under]}>
                <ScrollView scrollEnabled={stands && (html === null || !phone.leaf)} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: round + low + itself.back + itself.gap }}>
                  <Picture name={sight.picture} width={wide} height={Math.round(wide * sight.high)} corners={0} label={x.title} style={{ backgroundColor: thin(l.ground, 0) }} />
                </ScrollView>
              </Animated.View>
            ) : null}
            {stands && html && phone.leaf ? <Animated.View testID="page-live" style={[StyleSheet.absoluteFill, { bottom: round }, lives]}>{phone.leaf(html, low + itself.back + itself.gap, () => { if (!goes.current) live.value = withTiming(1, { duration: page.comesMs }); })}</Animated.View> : null}
          </Animated.View>
        </Animated.View>
      </Animated.View>
      <Animated.View pointerEvents="box-none" style={[styles.foot, { bottom: low, transform: [{ translateY: -up }], transitionProperty: 'transform', transitionDuration: page.comesMs }]}>
        <Animated.View pointerEvents="box-none" style={[styles.foot, styles.rows, shows]}>
          {html === null ? <Animated.View style={[pill, appear(page.comesMs)]}><Words testID="page-away" as="night" text={THING.pageAway} max={size.words - 2 * press.pad} still onHandle={again} /></Animated.View> : null}
          <Press testID="page-back" label={WORDS.back} onPress={back} style={pill}><T as="night" colour="ink">{WORDS.back}</T></Press>
        </Animated.View>
      </Animated.View>
      <GestureDetector gesture={swipe}><View accessible={false} style={[styles.edge, { top: size.top }]} /></GestureDetector>
    </View>
  );
}
const styles = StyleSheet.create({
  at: { position: 'absolute', left: 0, transformOrigin: 'left top' }, cut: { flex: 1, overflow: 'hidden' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0 }, rows: { alignItems: 'center', gap: itself.gap },
  pill: { minHeight: itself.back, borderRadius: itself.back / 2, paddingHorizontal: press.pad, paddingVertical: itself.gap / 2, justifyContent: 'center', borderWidth: 1 },
  edge: { position: 'absolute', left: 0, bottom: 0, width: sheet.side - 4 },
});
