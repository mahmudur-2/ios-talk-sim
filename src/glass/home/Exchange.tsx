// The talk on the glass, on Home and in a place: what she heard, whole, once his turn has ended, and then her words. While he speaks nothing is
// written: her light is the listening. On Home it stands under her, and what she said before moves up above it; in a place it stands above the bar, and a
// note under it: her words make room for it.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { HANDS } from '../../look/letters.ts';
import { gives, page, talked } from '../../look/measures.ts';
import { HOME } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { T, useLook } from '../look.tsx';
import { rise, run } from '../move.ts';
import { Scroll } from '../Scroll.tsx';
import { Words } from '../Words.tsx';
import { begins, says, shown } from './exchange.ts';
import type { Answer } from './exchange.ts';
import { Says, useGrown } from './Says.tsx';
import { leads } from './says.ts';
import { Tile } from './Tile.tsx';

const SMALLER = HANDS.older.size / HANDS.says.size;

export function Exchange() {
  const { her, now, exchange: x, turned } = useHer(), { at, size, landed, over, writing, earlier, lay, phone } = useGlass(), l = useLook(), { still } = l, grown = useGrown(), home = at === 'home', [low, setLow] = useState(0);    // low: how high the note is that stands under her words in a place
  const last = useRef(x), on = over === null && (!home || landed) && shown(x, home, now.open);
  if (x) last.current = x;                                                 // while it fades it still says what it said
  const { n, older, hers, over: ended, his } = last.current ?? begins(now.her), thinks = on && his !== '' && !hers;
  const [lines, setLines] = useState<Record<number, number>>({}), [hisHigh, setHisHigh] = useState(0), [slow, setSlow] = useState(false), there = useRef({ at, n: 0 });
  if (there.current.at !== at) there.current = { at, n };                  // what he has read already does not arrive once more in another place
  useEffect(() => {
    if (!thinks) return;
    const t = setTimeout(() => setSlow(true), page.longMs);
    return () => { clearTimeout(t); setSlow(false); };
  }, [thinks, his]);

  // from the top: the older lines, then the place of her sentence. One older line stands above that place, as in the design; more of them push it down,
  // and where all of it would reach the bar, the oldest goes first
  const high = (key: number, line: number) => (lines[key] ?? 1) * line * grown, small = HANDS.older.line, big = HANDS.says.line, room = size.height - size.above - size.under - (hers ? high(hers.key, big) : 0);
  const seen = older.slice(-talked.older);
  while (seen.length && seen.reduce((all, a) => all + high(a.key, small) + talked.apart, -talked.up) > room) seen.shift();
  const tops: Record<number, number> = {};
  let y = size.under - (seen.length && !writing ? talked.up : 0);
  for (const a of older.slice(0, older.length - seen.length)) tops[a.key] = y - high(a.key, small);
  for (const a of seen) { tops[a.key] = y; y += high(a.key, small) + talked.apart; }
  const hisTop = y + size.line - size.under, under = hers ? y + high(hers.key, big) : his ? hisTop + hisHigh : y;
  if (hers) tops[hers.key] = y;
  const note = now.note || (slow ? HOME.slow : ''), to = leads(note), leave = !on ? undefined : to.door ? () => { if (now.open) her.end(); lay('door'); } : to.phone ? phone.settings : undefined;    // a talk ends before her door lies over it: under that page it has no sign, and nothing he says gets anywhere
  const spot = (top: number) => (home ? { top } : { bottom: size.above }), long = his.length > talked.long, inHis = !home && his !== '' && !hers;             // inHis: in a place a note stands with his words while no answer of hers does
  const say = (a: Answer, old: boolean) => <Says testID={old ? undefined : 'hers'} lines={a.lines} free old={old} speaks={!old && now.state === 'speaking'} waits={a.key > there.current.n && his ? talked.fadesMs : 0} there={a.key <= there.current.n} onRest={now.open ? undefined : home ? earlier : turned} onLines={(k) => setLines((m) => (m[a.key] === k ? m : { ...m, [a.key]: k }))} />;
  return (
    <Animated.View pointerEvents={on ? 'box-none' : 'none'} accessibilityElementsHidden={!on} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'} style={[StyleSheet.absoluteFill, { opacity: on ? 1 : 0, transitionProperty: 'opacity', transitionDuration: talked.hidesMs }]}>
      {home ? [...older, ...(hers ? [hers] : [])].map((a) => <Moves key={a.key} y={tops[a.key]} old={a !== hers} shows={a === hers ? (ended ? page.reads[l.mode] : 1) : seen.includes(a) ? page.last : 0}>{say(a, a !== hers)}</Moves>)
        : hers ? <Animated.View key={hers.key} pointerEvents="box-none" style={[styles.line, spot(0), { opacity: ended ? page.reads[l.mode] : 1, transform: [{ translateY: note ? -low : 0 }], transitionProperty: ['opacity', 'transform'], transitionDuration: [talked.dimsMs, still ? 0 : page.comesMs] } as ViewStyle]}>{say(hers, false)}</Animated.View> : null}
      {his ? (
        <Animated.View key={his} pointerEvents={(long && !hers) || (leave && !home) ? 'box-none' : 'none'} style={[styles.line, spot(hisTop), { opacity: hers ? 0 : 1, transitionProperty: 'opacity', transitionDuration: talked.fadesMs }]}>
          <Animated.View onLayout={(e) => setHisHigh(e.nativeEvent.layout.height)} style={rise(still ? 0 : page.wordRise, page.wordMs)}>
            {long ? <View style={{ width: page.more, height: size.height - size.above - hisTop }}><Scroll ground={l.at(hisTop / size.height)}><T testID="his" as="his" style={styles.middle}>{his}</T></Scroll></View> : <Words testID="his" as="his" text={his} free max={page.more} still />}
            {now.gave.length && !long ? <View testID="gave" style={styles.gave}>{now.gave.map((g) => <Tile key={g.id} name={g.name} looks={g.looks} shut={g.private} />)}</View> : null}
          </Animated.View>
          {!inHis || !note ? null : <Quiet text={note} onHandle={leave} testID={now.note ? 'note' : undefined} />}
        </Animated.View>
      ) : null}
      {note && !inHis ? <View key={note} onLayout={(e) => setLow(e.nativeEvent.layout.height)} pointerEvents={leave ? 'box-none' : 'none'} style={[styles.line, spot(says(x) ? under : size.under)]}><Quiet text={note} alone={!says(x)} onHandle={leave} testID={now.note ? 'note' : undefined} /></View> : null}
    </Animated.View>
  );
}

// a small line of hers: that it takes a moment, or what went wrong. A note that is gone again at once is never seen
function Quiet({ text, alone = false, onHandle, testID }: { text: string; alone?: boolean; onHandle?: () => void; testID?: string }) {
  const { size } = useGlass(), { still } = useLook();
  return <Animated.View style={[{ marginTop: alone ? 0 : page.gap }, rise(still ? 0 : page.wordRise, page.wordMs, talked.noteMs)]}><Words testID={testID} as={alone ? 'says' : 'more'} colour="sub" text={text} max={alone ? size.words : page.more} still onHandle={onHandle} /></Animated.View>;
}

// one answer, one object the whole way: from the place of her sentence up among the older lines, smaller and dimmer
function Moves({ y, old, shows, children }: { y: number; old: boolean; shows: number; children: ReactNode }) {
  const { t, still } = useLook(), top = useSharedValue(y), size = useSharedValue(old ? SMALLER : 1), show = useSharedValue(shows), was = useRef(y), { move } = t.motion;
  useEffect(() => {
    const far = Math.abs(y - was.current);
    top.value = run(y, move, far, still); size.value = run(old ? SMALLER : 1, move, far, still);
    was.current = y;
  }, [y, old, move, still, top, size]);
  useEffect(() => { show.value = withTiming(shows, { duration: talked.dimsMs }); }, [shows, show]);
  const moves = useAnimatedStyle(() => ({ opacity: show.value, transform: [{ translateY: top.value }, { scale: size.value }] }));
  return <Animated.View pointerEvents={old ? 'none' : 'box-none'} style={[styles.line, styles.top, moves]}>{children}</Animated.View>;
}
const styles = StyleSheet.create({ line: { position: 'absolute', left: 0, right: 0, alignItems: 'center' }, top: { top: 0, transformOrigin: 'top' }, middle: { textAlign: 'center' }, gave: { flexDirection: 'row', justifyContent: 'center', gap: gives.tileGap, marginTop: page.gap } });
