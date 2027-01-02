// His yes, when something of his leaves the house or cannot be tapped by mistake: a knob that he slides to its end. Near it the knob goes home by
// itself, under his finger and with one soft tick (yes.ts): so he sees and feels what letting go will say. At the end it is his yes; anywhere else the
// knob springs back. The finger that lands here keeps the slide, however it drifts up or down on its way (4 px in any direction are enough, before a
// sheet or a list may take it), and the knob goes as far as the finger went since it touched. A gesture counts its own way only from the moment it takes
// over, and a browser forgets where a finger was lifted outside: so both are read here. A slide that the phone takes from him (a call comes in) is no
// yes, nor is one with a second finger on it.
// done: it was taken; the knob holds and shows a check until the result stands in its place. fails: another one each time his yes did not get out: the knob comes back.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { page, slide } from '../look/measures.ts';
import { useGlass } from './here.ts';
import { thin } from './light/paint.ts';
import { T, useLook } from './look.tsx';
import { run } from './move.ts';
import { isHome } from './yes.ts';

export function Slide({ words, done, fails, onEnd, testID }: { words: string; done: boolean; fails?: unknown; onEnd: () => void; testID?: string }) {
  const l = useLook(), { phone } = useGlass(), [wide, setWide] = useState(0), far = Math.max(1, wide - slide.knob - 2 * slide.edge), rewind = l.t.motion.rewind, still = l.still;
  // way: as far as his finger went; home: the knob is at its end; leads: 0 to 1, how far it has left the finger for that end. So it goes there, and comes out again, and never jumps
  const from = useSharedValue(0), held = useSharedValue(false), way = useSharedValue(0), home = useSharedValue(false), leads = useSharedValue(0);
  const place = () => { 'worklet'; return way.value + (far - way.value) * leads.value; }, x = useDerivedValue(place);
  const round = Math.min(l.shape.button, slide.height / 2), joins = () => phone.tick('soft'), taken = () => { phone.tick('yes'); onEnd(); };
  useEffect(() => { leads.value = run(done ? 1 : 0, rewind, far, still); if (!done) way.value = run(0, rewind, far, still); }, [done, fails, far, rewind, still, way, leads]);
  const follow = (at: number) => {
    'worklet';
    if (!held.value) return;
    const went = Math.min(far, Math.max(0, at - from.value)), is = isHome(went, far, home.value);
    way.value = went;
    if (is === home.value) return;
    home.value = is; leads.value = run(is ? 1 : 0, rewind, far, still);
    if (is) scheduleOnRN(joins);
  };
  const pan = Gesture.Pan().enabled(!done && wide > 0).minDistance(slide.start).maxPointers(1)
    .onBegin((e) => { from.value = e.absoluteX; home.value = false; leads.value = 0; }).onStart((e) => { held.value = true; follow(e.absoluteX); }).onUpdate((e) => follow(e.absoluteX)).onTouchesUp((e) => follow(e.changedTouches[0].absoluteX))
    .onEnd((_e, whole) => { if (whole && home.value) scheduleOnRN(taken); else { way.value = place(); leads.value = 0; way.value = run(0, rewind, far, still); } }).onFinalize(() => { held.value = false; });
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const trail = useAnimatedStyle(() => ({ opacity: Math.min(1, x.value / slide.shows), transform: [{ translateX: x.value + slide.knob + 2 * slide.edge - wide }] }));
  const says = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - (2 * x.value) / far) }));
  const sign = (shows: boolean, d: string) => <Animated.View style={[StyleSheet.absoluteFill, styles.middle, { opacity: shows ? 1 : 0, transitionProperty: 'opacity', transitionDuration: page.quickMs }]}><Svg width={22} height={22} viewBox="0 0 22 22"><Path d={d} stroke={l.c.page} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></Animated.View>;
  return (
    <GestureDetector gesture={pan}>
      <View testID={testID} accessible accessibilityRole="button" accessibilityLabel={words} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => { if (!done) taken(); }} onLayout={(e) => setWide(e.nativeEvent.layout.width)}
        style={{ height: slide.height, borderRadius: round, backgroundColor: l.c.soft, overflow: 'hidden' }}>
        {l.id === 'zinc' ? <View style={[StyleSheet.absoluteFill, { borderRadius: round, borderWidth: 1, borderColor: l.c.line }]} /> : null}
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: wide, borderRadius: round, backgroundColor: thin(l.c.accent, slide.trail) }, trail]} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.middle, { paddingLeft: slide.knob }, says]}><T as="button" colour="sub">{words}</T></Animated.View>
        <Animated.View testID={testID && `${testID}-knob`} style={[{ position: 'absolute', left: slide.edge, top: slide.edge, width: slide.knob, height: slide.knob, borderRadius: Math.max(slide.edge, round - slide.edge), backgroundColor: l.c.ink }, knob]}>
          {sign(!done, 'M5 11H17M12 6L17 11L12 16')}{sign(done, 'M5 11.5L9.2 15.7L17 7')}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
const styles = StyleSheet.create({ middle: { alignItems: 'center', justifyContent: 'center' } });
