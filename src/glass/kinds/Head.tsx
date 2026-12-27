// The first lines of a thing, open: whose it is, with its point as a dot; his own words, never a summary of them; and at their right the picture that
// he gave with them. A touch on the picture lets it grow until he can read it, and another touch lets it go back.
import { useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Thing } from '../../contract/things.ts';
import { sheet, thing } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { Bullet } from '../home/Bullet.tsx';
import { Press, T, useLook } from '../look.tsx';
import { run } from '../move.ts';
import { Picture } from '../Picture.tsx';
import { Words } from '../Words.tsx';

export type From = { name: string; x: number; y: number };
// dot: its point has landed here. own: his words and the picture stand in the body itself
export function Head({ thing: x, dot, own, grows, hides }: { thing: Thing; dot: boolean; own: boolean; grows: (from: From) => void; hides: boolean }) {
  const { size } = useGlass(), at = useRef<ComponentRef<typeof View>>(null), { how, when, words, picture } = x.came, shows = picture && !own, [w, h] = thing.picture;
  const says = when || words ? `${THING.came[how]}${when ? `, ${when}` : ''}` : '', label = [x.project, says].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', gap: thing.pictureGap }}>
      <View style={{ flex: 1 }}>
        {label ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: thing.dotGap }}><View style={{ width: thing.dot, opacity: dot ? 1 : 0 }}><Bullet tint={x.tint} size={thing.dot} /></View><T as="label" style={{ flex: 1 }}>{label}</T></View> : null}
        {words && !own ? <View style={{ marginTop: thing.his }}><Words testID="his-words" as="quiet" text={`“${words}”`} max={size.width - 2 * sheet.side - (shows ? w + thing.pictureGap : 0)} left still /></View> : null}
      </View>
      {shows ? (
        <View ref={at} collapsable={false} style={{ opacity: hides ? 0 : 1 }}>
          <Press testID="his-picture" label={THING.picture} onPress={() => at.current?.measureInWindow((x0, y0) => grows({ name: picture, x: x0, y: y0 }))}><Picture name={picture} width={w} height={h} /></Press>
        </View>
      ) : null}
    </View>
  );
}

// one object: the small picture itself grows, and goes back to where it stood
export function Large({ from, gone }: { from: From; gone: () => void }) {
  const l = useLook(), { size } = useGlass(), { enter, move } = l.t.motion, k = useSharedValue(0), [w, h] = thing.picture, room = size.height - sheet.from - sheet.pad - sheet.foot, wide = Math.min(size.width - 2 * sheet.side, (room * w) / h), high = (wide * h) / w;
  const x = (size.width - wide) / 2, y = sheet.from + sheet.pad + (room - high) / 2, small = w / wide, still = l.still;
  useEffect(() => { k.value = run(1, enter, high, still); }, [k, enter, high, still]);
  const back = () => { k.value = run(0, move, high, still, () => { 'worklet'; scheduleOnRN(gone); }); };
  const covers = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, k.value)) }));
  const grows = useAnimatedStyle(() => {
    const s = still ? 1 : small + (1 - small) * k.value, dx = still ? 0 : (from.x + w / 2 - x - wide / 2) * (1 - k.value), dy = still ? 0 : (from.y + h / 2 - y - high / 2) * (1 - k.value);
    return { opacity: still ? k.value : 1, transform: [{ translateX: dx }, { translateY: dy }, { scale: s }] };
  });
  return (
    <Pressable testID="large-picture" accessibilityRole="button" accessibilityLabel={THING.close} onPress={back} style={StyleSheet.absoluteFill}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: sheet.from + 1, bottom: 0, borderTopLeftRadius: l.shape.sheet, borderTopRightRadius: l.shape.sheet, backgroundColor: l.ground }, covers]} />
      <Animated.View style={[{ position: 'absolute', left: x, top: y }, grows]}><Picture name={from.name} width={wide} height={high} /></Animated.View>
    </Pressable>
  );
}
