// What she holds, from a push up on Home: what needs him, what is in motion, what is done. A line opens its thing; thrown to the left, it is let
// go, and for five seconds he can have it back. A pull down at the top folds all of it away, and so does her light.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { Reminder, Thing } from '../../contract/things.ts';
import { HANDS } from '../../look/letters.ts';
import { holds, page, press } from '../../look/measures.ts';
import { HOLDS, HOME } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Layer } from '../Layer.tsx';
import { Press, T, useLook } from '../look.tsx';
import { appear, rise, run } from '../move.ts';
import { Picture } from '../Picture.tsx';
import { Scroll } from '../Scroll.tsx';
import { Words } from '../Words.tsx';
import { Dim } from '../kinds/Foot.tsx';
import { same } from '../places/work.ts';
import { Bullet } from './Bullet.tsx';
import { kept } from './days.ts';
import { layersOf } from './layers.ts';
import { useGrown } from './Says.tsx';

export function Holds() {
  const { her, now } = useHer(), { size, lay } = useGlass(), l = useLook(), [gone, setGone] = useState<readonly string[]>([]), [undo, setUndo] = useState<string | null>(null);
  const [all, setAll] = useState(false), [rests, setRests] = useState(false), { due, needs, ahead, motion, resting, done, nothing } = layersOf(now.holds);
  // she is told when the five seconds are over, when he lets the next one go, or when he leaves
  const waits = useRef<string | null>(null), tell = useRef(() => {});
  tell.current = () => { if (waits.current) her.act({ on: waits.current, does: 'gone' }); waits.current = null; };
  const letGo = (id: string) => { tell.current(); waits.current = id; setGone((g) => [...g, id]); setUndo(id); };
  const back = () => { waits.current = null; setGone((g) => g.filter((x) => x !== undo)); setUndo(null); };
  useEffect(() => { if (!undo) return; const t = setTimeout(() => { tell.current(); setUndo(null); }, holds.undoMs); return () => clearTimeout(t); }, [undo]);
  useEffect(() => () => tell.current(), []);
  const there = (id: string) => now.holds.things.some((x) => x.id === id);
  useEffect(() => { setGone((g) => (g.every(there) ? g : g.filter(there))); }, [now.holds]);      // it has left: does she bring it again, it stands here again

  let n = 0;                                                               // the lines come one after another, from the top
  const comes = (node: ReactNode, key?: string) => <Comes key={key} n={n++}>{node}</Comes>;
  const here = (xs: readonly Thing[]) => xs.filter((x) => !gone.includes(x.id));
  const head = (text: string, away: boolean) => <Fold away={away}>{comes(<T as="label" accessibilityRole="header" style={n ? styles.head : styles.top}>{text}</T>)}</Fold>;
  // what she is on right now is not thrown away: her hands go on, and it would stand here again in a moment. "Stop that" is a word to her
  const thrown = (x: Thing, line: (calm: () => boolean) => ReactNode) => x.stands === 'now' || x.stands === 'waiting' ? comes(line(() => true), x.id) : <Fold key={x.id} away={gone.includes(x.id)}><Throws away={gone.includes(x.id)} onGone={() => letGo(x.id)}>{(calm) => comes(line(calm))}</Throws></Fold>;
  const lines = (xs: readonly Thing[], follows = false) => xs.map((x) => thrown(x, (calm) => <Line thing={x} calm={calm} top={follows || x.id !== here(xs)[0]?.id} />));
  const later = all ? ahead : ahead.slice(0, holds.reminders), more = ahead.length - later.length;
  return (
    <Layer testID="holds">
      <Scroll testID="holds.lines" ground={l.at(page.earlier / size.height)} foot onPast={(edge) => { if (edge === 'start') lay(null); }} inner={{ paddingHorizontal: page.side, paddingBottom: size.above + holds.undoHigh }}>
        {nothing ? comes(<Words as="older" text={HOME.holding} max={page.more} still />) : null}
        {due.length || needs.length ? head(HOLDS.needs, !due.length && !here(needs).length) : null}
        {due.map((r, i) => comes(<Due reminder={r} top={i > 0} />, r.id))}
        {lines(needs, due.length > 0)}
        {later.length ? comes(
          <View style={styles.later}>
            {later.map((r) => <T key={r.id} as="quiet">{kept(r.ahead)}</T>)}
            {more ? <Press testID="holds.more" small role="link" onPress={() => setAll(true)} box={styles.fits}><T as="quiet">{HOLDS.more[Math.min(more, HOLDS.more.length) - 1]}</T></Press> : null}
          </View>) : null}
        {motion.length || now.holds.rests ? head(HOLDS.motion, !here(motion).length && !now.holds.rests) : null}
        {lines(motion)}
        {now.holds.rests ? comes(<Press testID="holds.rests" onPress={() => setRests(!rests)} style={styles.rests}><Words as="more" text={now.holds.rests} max={size.width - 2 * page.side} left still /></Press>) : null}
        {resting.length ? <Fold away={!rests}>{lines(resting, true)}</Fold> : null}
        {done.length ? head(HOLDS.done, !done.some((d) => here(d.things).length)) : null}
        {done.map((d, i) => (
          <View key={`${i} ${d.name}`}>
            {d.name ? <Fold away={!here(d.things).length}>{comes(<T as="night" accessibilityRole="header" style={i ? styles.night : styles.first}>{d.name}</T>)}</Fold> : null}
            {d.things.map((x) => thrown(x, (calm) => <Done thing={x} calm={calm} />))}
          </View>
        ))}
      </Scroll>
      {undo ? <Animated.View key={undo} pointerEvents="box-none" style={[styles.over, { bottom: size.above - page.talk + holds.over }, rise(l.still ? 0 : holds.over, page.comesMs)]}><View style={[styles.undo, { backgroundColor: l.ground, borderColor: l.d.rim[l.mode], boxShadow: l.d.shadow[l.mode] ?? undefined }]}><Words testID="undo" as="night" text={HOLDS.gone} max={size.words} still onHandle={back} /></View></Animated.View> : null}
    </Layer>
  );
}

// a thing that waits for him, that is in her hands, or that waits its turn
function Line({ thing: x, calm, top }: { thing: Thing; calm: () => boolean; top: boolean }) {
  const { open } = useGlass(), { c } = useLook(), high = HANDS.older.line * useGrown(), last = x.stands === 'now' ? x.steps?.[0] : undefined, step = last && !same(last, x.line) ? last : undefined;
  return (
    <Dim on={x.touch === 'sent'}><Press testID={`line-${x.id}`} label={x.line} onPress={() => { if (calm()) open(x.id); }} style={[styles.line, top ? { borderTopWidth: 1, borderColor: c.line } : null]}>
      <View style={[styles.point, { height: high }]}><Bullet tint={x.tint} size={holds.point} /></View>
      <View style={styles.rest}><Even as="older" text={x.line} beside={holds.point + holds.pointGap} />{step ? <Animated.View key={step} style={[styles.step, appear(page.comesMs)]}><T as="quiet">{step}</T></Animated.View> : null}</View>
    </Press></Dim>
  );
}
// a reminder whose hour has come
function Due({ reminder: r, top }: { reminder: Reminder; top: boolean }) {
  const { her } = useHer(), { c } = useLook();
  return (
    <View style={[styles.line, styles.due, top ? { borderTopWidth: 1, borderColor: c.line } : null]}>
      <View style={styles.point} />
      <View style={styles.rest}>
        <Even as="older" text={r.says} beside={holds.point + holds.pointGap} />
        <View style={styles.words}>{(['done', 'hour'] as const).map((does) => <Press key={does} testID={`${does}-${r.id}`} label={HOLDS.reminder[does]} onPress={() => her.act({ on: r.id, does })} style={styles.word}><T as="small">{HOLDS.reminder[does]}</T></Press>)}</View>
      </View>
    </View>
  );
}
function Done({ thing: x, calm }: { thing: Thing; calm: () => boolean }) {
  const { open } = useGlass(), { c } = useLook();
  return (
    <Dim on={x.touch === 'sent'}><Press testID={`line-${x.id}`} label={x.line} onPress={() => { if (calm()) open(x.id); }} style={styles.done}>
      {x.picture ? <Picture name={x.picture} width={holds.picture} height={holds.picture} whole={x.kind === 'made' ? Math.round(holds.picture * x.body.sight.high) : undefined} /> : null}
      <View style={styles.rest}>
        <Even as="more" text={x.line} beside={x.picture ? holds.picture + holds.pictureGap : 0} />
        {x.result && !same(x.result.says, x.line) ? (
          <View style={styles.result}>
            <View style={styles.check}>{x.stands === 'failed' || x.touch === 'not' ? <View style={{ width: holds.bar[0], height: holds.bar[1], borderRadius: 1, backgroundColor: c.bad }} /> : <Svg width={holds.check} height={holds.check} viewBox="0 0 12 12"><Path d="M2 6.4L4.8 9.1L10 3.2" stroke={c.ok} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>}</View>
            <T as="caption" style={styles.rest}>{x.result.says}</T>
          </View>
        ) : null}
      </View>
    </Press></Dim>
  );
}

// her sentence in a list: it begins at the left, and its lines end evenly. beside: what stands at its left
function Even({ as, text, beside }: { as: 'older' | 'more'; text: string; beside: number }) {
  const { size } = useGlass();
  return <Words as={as} colour="ink" text={text} max={size.width - 2 * page.side - beside} left still />;
}
// one line of the layers as it arrives; its place in the row of them is the one it had then
function Comes({ n, children }: { n: number; children: ReactNode }) {
  const { still } = useLook(), at = useRef(n);
  return <Animated.View style={rise(still ? 0 : holds.rise, page.comesMs, still ? 0 : holds.apart * at.current)}>{children}</Animated.View>;
}
// what is let go closes its gap in the look's own movement, and opens it again when he wants it back
function Fold({ away, children }: { away: boolean; children: ReactNode }) {
  const { t, still } = useLook(), { move } = t.motion, high = useSharedValue(0), shows = useSharedValue(away ? 0 : 1);
  useEffect(() => { shows.value = run(away ? 0 : 1, move, high.value, still); }, [away, move, still, shows, high]);
  const folds = useAnimatedStyle(() => (shows.value === 1 ? { height: 'auto' as const, overflow: 'visible' as const, opacity: 1 } : { height: Math.max(0, high.value * shows.value), overflow: 'hidden' as const, opacity: Math.min(1, Math.max(0, shows.value)) }));
  return <Animated.View pointerEvents={away ? 'none' : 'box-none'} accessibilityElementsHidden={away} importantForAccessibility={away ? 'no-hide-descendants' : 'auto'} style={folds}><View onLayout={(e) => { high.value = e.nativeEvent.layout.height; }}>{children}</View></Animated.View>;
}
// calm: the finger that lifts now has thrown nothing
function Throws({ away, onGone, children }: { away: boolean; onGone: () => void; children: (calm: () => boolean) => ReactNode }) {
  const { size: { width } } = useGlass(), { t, still } = useLook(), { move } = t.motion, x = useSharedValue(0), thrown = useRef(false), last = useRef(onGone);
  last.current = onGone;
  useEffect(() => { if (!away) x.value = 0; }, [away, x]);
  const gesture = useMemo(() => {
    const mark = (on: boolean) => { thrown.current = on; }, gone = () => last.current();
    return Gesture.Pan().activeOffsetX([-press.slop, 10_000]).failOffsetY([-10, 10]).onBegin(() => { scheduleOnRN(mark, false); }).onStart(() => { scheduleOnRN(mark, true); })
      .onUpdate((e) => { x.value = Math.min(0, e.translationX); })
      .onEnd((e) => {
        if (e.translationX < -holds.letGo || e.velocityX < -holds.flick) x.value = withTiming(-width, { duration: holds.leavesMs }, () => { scheduleOnRN(gone); });
        else x.value = run(0, move, -e.translationX, still);
      });
  }, [move, still, width, x]);
  const moves = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: 1 + (0.8 * x.value) / width }));
  return <GestureDetector gesture={gesture} touchAction="pan-y"><Animated.View style={moves}>{children(() => !thrown.current)}</Animated.View></GestureDetector>;
}
const styles = StyleSheet.create({
  top: { paddingBottom: 6 }, head: { paddingTop: 20, paddingBottom: 6 },
  line: { flexDirection: 'row', paddingVertical: holds.pad }, point: { width: holds.point + holds.pointGap, justifyContent: 'center' }, rest: { flexShrink: 1, flexGrow: 1 }, step: { marginTop: 4 },
  due: { paddingBottom: 0 }, words: { flexDirection: 'row', gap: holds.words }, word: { height: holds.wordHigh, justifyContent: 'center' },
  later: { paddingVertical: holds.pad, gap: 6 }, fits: { alignSelf: 'flex-start' }, rests: { paddingVertical: holds.pad },
  first: { paddingBottom: 4 }, night: { paddingTop: 14, paddingBottom: 4 },
  done: { flexDirection: 'row', alignItems: 'center', gap: holds.pictureGap, paddingVertical: 8 }, result: { flexDirection: 'row', marginTop: 1 }, check: { width: 18, height: 18, justifyContent: 'center' },
  over: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  undo: { height: holds.undoHigh, borderRadius: holds.undoHigh / 2, paddingHorizontal: press.pad, justifyContent: 'center', borderWidth: 1 },
});
