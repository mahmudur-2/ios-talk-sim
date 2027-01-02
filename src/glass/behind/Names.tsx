// Her name, unfolded: the names she can take, first who talks and then who works, and the way to the page about her. They come from the top, one
// after another, and leave from the last one up. A touch on a name and she is that; a touch anywhere else folds them, and so does her light (the root).
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Mind } from '../../contract/things.ts';
import { minds as sizes, names, page } from '../../look/measures.ts';
import { ABOUT, WORDS } from '../../look/words.ts';
import { handlesOf } from '../handles.ts';
import { useGlass, useHer } from '../here.ts';
import { Press, T, useLook } from '../look.tsx';
import { rise, vanish } from '../move.ts';
import { Fold } from '../places/Fold.tsx';
import { Sentence } from '../places/Sentence.tsx';
import { Words } from '../Words.tsx';

const HERSELF: Mind = { id: 'herself', stands: 'in' };
const breath = { animationName: { from: { opacity: sizes.wakes }, '50%': { opacity: 1 }, to: { opacity: sizes.wakes } }, animationDuration: sizes.breathMs, animationIterationCount: 'infinite' as const, animationTimingFunction: 'ease-in-out' as const };

export function Names() {
  const { her, now } = useHer(), { size, over, lay } = useGlass(), { still } = useLook(), open = over === 'names', all = now.holds.minds?.length ? now.holds.minds : [HERSELF], last = all.length;
  const [touched, setTouched] = useState<{ id: string } | null>(null), is = all.find((x) => x.id === touched?.id), stays = !is ? null : is.stands === 'wakes' ? sizes.wakingMs : is.stands !== 'in' ? null : !is.as ? names.stays : is.as.choices ? null : sizes.wakingMs;
  // what stands there then: she is that name, or it wakes; one that has words to choose stays open, and so does one that has no room
  useEffect(() => { if (!touched || stays === null) return; const x = setTimeout(() => lay(null), stays); return () => clearTimeout(x); }, [touched, stays, lay]);
  useEffect(() => { if (open) her.thinks(true); }, [open, her]);             // his word in a talk, or the hour, may have changed who thinks for her
  useEffect(() => () => her.thinks(false), [her]);                           // and a note of what did not go through goes with them: it is not there when he opens them again
  const choose = (x: Mind) => { if (all[0] !== HERSELF) her.act({ on: x.id, does: 'be' }); setTouched({ id: x.id }); };
  const row = (i: number, child: ReactNode) => <Animated.View style={[{ alignItems: 'center' }, open ? rise(still ? 0 : names.rise, page.comesMs, still ? 0 : names.apart * i) : { ...vanish(page.leavesMs), animationDelay: still ? 0 : names.back * (last - i) }]}>{child}</Animated.View>;
  return (
    <View testID="names" pointerEvents={open ? 'auto' : 'none'} style={StyleSheet.absoluteFill}>
      <Pressable accessibilityLabel={WORDS.close} style={StyleSheet.absoluteFill} onPress={() => lay(null)} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: size.top + names.top, alignItems: 'center' }}>
        {all.map((x, i) => <View key={x.id} style={i && x.works && !all[i - 1].works ? { marginTop: sizes.apart } : null}>{row(i, <Name mind={x} name={x.name ? `${her.name} × ${x.name}` : her.name} onPress={() => choose(x)} />)}</View>)}
        <View style={{ marginTop: names.rest }}>{row(last, <Words testID="names-about" as="more" text={`[${ABOUT.rest}]`} max={size.words} still onHandle={() => lay('about')} />)}</View>
      </View>
    </View>
  );
}

// a name, and under it one line where there is something true to say; a handle in that line belongs to her sentence over it. What sleeps cannot be touched
function Name({ mind: x, name, onPress }: { mind: Mind; name: string; onPress: () => void }) {
  const { her } = useHer(), { still } = useLook(), sleeps = x.stands === 'sleeps', said = <T as="inside" colour={x.stands === 'in' || x.stands === 'wakes' ? 'ink' : 'sub'}>{name}</T>, stand = { minHeight: names.line, justifyContent: 'center' } as const, as = x.stands === 'in' ? x.as : undefined;
  const text = x.caption ?? '', hands = handlesOf(text), caption = <View style={{ paddingTop: hands.length ? sizes.hand : sizes.under, paddingBottom: sizes.as }}><Words testID={`names-${x.id}-caption`} as="quiet" text={text} max={sizes.caption} still onHandle={(n) => her.act({ on: as?.id ?? x.id, does: 'touch', with: hands[n] })} /></View>;
  return (
    <>
      {sleeps ? <View accessible accessibilityLabel={name} accessibilityState={{ disabled: true }} style={[stand, { opacity: sizes.sleeps }]}>{said}</View>
        : <Press label={name} testID={`names-${x.id}`} small onPress={onPress} style={stand}>{x.stands === 'wakes' ? <Animated.View style={still ? { opacity: sizes.wakes } : breath}>{said}</Animated.View> : said}</Press>}
      <Fold open={!!as}>{as ? <Sentence line={as} middle above={sizes.as} under={x.caption ? caption : undefined} /> : null}</Fold>
      <Fold open={!!x.caption && !as}>{caption}</Fold>
    </>
  );
}
