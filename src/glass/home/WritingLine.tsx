// The pill as a writing line: his words, the sign that sends them, and, where she takes them, what he gives her with them and his voice note.
// The root gives it the pill; it says how many lines high it is. A swipe down on it closes the keyboard.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import type { TextInputKeyPressEvent, TextStyle } from 'react-native';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { bar, gives, page, talked } from '../../look/measures.ts';
import { GIVES, HOME, SEE, WORDS } from '../../look/words.ts';
import type { Given } from '../../phone/port.ts';
import { lost } from '../her.ts';
import { useGlass, useHer } from '../here.ts';
import { Press, T, useLook } from '../look.tsx';
import { appear, spins } from '../move.ts';
import { Tile } from './Tile.tsx';

const FROM = [['camera', SEE.camera], ['photo', SEE.photos], ['file', SEE.file]] as const, TILE_HIGH = gives.tile[1] + gives.tileGap, NONE: readonly Given[] = [];
const SWIPED = Platform.OS === 'web' ? ({ touchAction: 'none' } as object as TextStyle) : null;   // a browser would keep a finger on the field for itself
const returns = (send: () => void) => Platform.OS === 'web' ? (e: TextInputKeyPressEvent) => { if (e.nativeEvent.key === 'Enter') { e.preventDefault(); send(); } } : undefined;   // a browser's field of several lines knows no Return that sends
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function WritingLine({ onLines }: { onLines: (n: number) => void }) {
  const { her, now } = useHer(), { phone, write, asks, goes, talk } = useGlass(), l = useLook(), { c } = l, field = useRef<ComponentRef<typeof TextInput>>(null);
  const [own, setOwn] = useState(''), text = goes ? own : now.draft, words = text.trim();       // goes: these words are for a thing; what he had begun to write to her waits
  const [rows, setRows] = useState(1), [menu, setMenu] = useState(false), [keeps, setKeeps] = useState(false), [comes, setComes] = useState(false), [how, setHow] = useState(false), [records, setRecords] = useState<'no' | 'on' | 'away'>('no');   // keeps: the next thing is private; comes: his phone makes ready what he has picked
  const given = goes ? NONE : now.given, busy = !goes && (comes || now.giving), sends = words !== '' || given.length > 0 || busy;
  // no voice note while a talk is open: she hears him there already
  const { pick } = phone, takes = !goes && !!pick && now.can.includes('toss'), full = given.length >= gives.most || busy, hears = !goes && !!her.note && !now.open && now.can.includes('note') && !sends, lines = Math.min(bar.fieldLines, rows), on = records !== 'no';
  // a browser would set the first letter before his half line
  useEffect(() => { field.current?.focus(); (field.current as { setSelectionRange?: (from: number, to: number) => void } | null)?.setSelectionRange?.(text.length, text.length); }, []);
  useEffect(() => { onLines(lines + (given.length ? TILE_HIGH / bar.fieldLine : 0)); }, [lines, given.length, onLines]);
  useEffect(() => { if (!how) return; const t = setTimeout(() => setHow(false), talked.copiedMs); return () => clearTimeout(t); }, [how]);
  const send = () => { if (busy || !sends) return; if (goes) { goes(words); write(false); return; } if (lost(now)) { talk(); return; } if (her.write(text)) { setMenu(false); if (now.open && !given.length) { write(false); return; } } field.current?.focus(); };   // in a talk the line goes with his words: it is for one turn. Else the field stays his: in a browser the touch on the sign has taken its focus
  // with something for her the line stays until she has all of it and his words have followed: what did not get there is still in it
  const goesUp = useRef(now.giving);
  useEffect(() => { const over = goesUp.current && !now.giving; goesUp.current = now.giving; if (over && now.open && !now.given.length && !now.draft) write(false); }, [now, write]);
  const take = (from: (typeof FROM)[number][0]) => { const own = keeps; setMenu(false); setKeeps(false); setComes(true); void pick?.(from).then((it) => { setComes(false); if (it) her.give(own && !('not' in it) ? { ...it, private: true } : it); field.current?.focus(); }); };

  const down = useMemo(() => Gesture.Pan().enabled(rows <= bar.fieldLines && !on).activeOffsetY([-10_000, gives.close]).onStart(() => { scheduleOnRN(write, false); }), [rows, on, write]);
  // his voice note lasts as long as his finger lies on the sign; far to the left, letting go throws it away
  const hold = useMemo(() => {
    const begin = () => { setRecords('on'); her.note?.begin(); }, slide = (away: boolean) => setRecords((r) => (r === 'no' ? r : away ? 'away' : 'on')), end = (away: boolean) => { setRecords('no'); her.note?.end(!away); };
    const note = Gesture.Pan().activateAfterLongPress(bar.holdMs).onStart(() => { scheduleOnRN(begin); }).onUpdate((e) => { scheduleOnRN(slide, e.translationX < -gives.cancel); })
      .onEnd((e, kept) => { scheduleOnRN(end, !kept || e.translationX < -gives.cancel); });
    return Gesture.Exclusive(note, Gesture.Tap().onEnd(() => { scheduleOnRN(setHow, true); }));
  }, [her]);

  return (
    <GestureDetector gesture={down}><View style={styles.all}>
      {menu ? (
        <Animated.View testID="gives" style={[styles.menu, { backgroundColor: l.ground, borderRadius: l.shape.block, borderColor: l.d.rim[l.mode], boxShadow: l.d.shadow[l.mode] ?? undefined }, appear(page.comesMs)]}>
          {FROM.map(([from, words]) => <Press key={from} testID={`give-${from}`} label={words} onPress={() => take(from)} style={styles.from}><T as="body" allowFontScaling={false}>{words}</T></Press>)}
          <Press testID="give-private" label={GIVES.private} value={keeps ? GIVES.on : GIVES.off} onPress={() => setKeeps(!keeps)} style={[styles.from, styles.keeps, { borderColor: c.line }]}>
            <T as="body" allowFontScaling={false} colour={keeps ? 'ink' : 'sub'}>{GIVES.private}</T>
            <View style={[styles.switch, { backgroundColor: keeps ? c.accent : c.soft, alignItems: keeps ? 'flex-end' : 'flex-start' }]}><View style={[styles.knob, { backgroundColor: keeps ? c.onAccent : c.sub }]} /></View>
          </Press>
        </Animated.View>
      ) : null}
      {given.length ? <View style={styles.tiles}>{given.map((g, i) => (
        <View key={g.id} style={styles.tile}>
          <Tile name={g.name} looks={g.looks} shut={g.private} />
          <Press testID={`out-${i}`} label={GIVES.out} onPress={() => { goesUp.current = false; her.takeOut(g.id); }} box={styles.outAt} style={styles.sign}>
            <View style={[styles.out, { backgroundColor: c.ink }]}><Svg width={8} height={8} viewBox="0 0 8 8"><Path d="M1.2 1.2L6.8 6.8M6.8 1.2L1.2 6.8" stroke={c.page} strokeWidth={1.5} strokeLinecap="round" /></Svg></View>
          </Press>
        </View>
      ))}</View> : null}
      <View style={styles.row}>
        {takes && !on ? (
          <Press testID="gives.plus" label={GIVES.plus} disabled={full} onPress={() => { setMenu(!menu); setKeeps(false); }} box={[styles.signAt, { marginLeft: 8, opacity: full ? bar.closedAlpha : 1 }]} style={styles.sign}>
            <Svg width={gives.plus} height={gives.plus} viewBox="0 0 20 20"><Path d="M10 2.5V17.5M2.5 10H17.5" stroke={c.sub} strokeWidth={gives.line} strokeLinecap="round" /></Svg>
          </Press>
        ) : null}
        <View style={{ flex: 1, marginLeft: takes && !on ? 2 : 22, marginRight: sends || hears ? 4 : 22, marginVertical: (bar.height - bar.fieldLine) / 2, height: bar.fieldLine * lines }}>
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.mirror} onLayout={(e) => setRows(Math.max(1, Math.round(e.nativeEvent.layout.height / bar.fieldLine)))}><T as="body" allowFontScaling={false}>{`${text}\u200b`}</T></View>
          {on ? <Note away={records === 'away'} /> : (
            <TextInput ref={field} testID="composer.field" multiline value={text} onChangeText={goes ? setOwn : her.draft} onSubmitEditing={send} submitBehavior="submit" returnKeyType="send" autoCorrect={false} onKeyPress={returns(send)} keyboardAppearance={l.mode} placeholder={how ? GIVES.note : asks ?? HOME.write} placeholderTextColor={c.sub} selectionColor={c.accent} accessibilityLabel={asks ?? HOME.write} allowFontScaling={false}
              style={[l.text('body'), StyleSheet.absoluteFill, { padding: 0, textAlignVertical: 'top' }, rows <= bar.fieldLines ? SWIPED : null]} />
          )}
        </View>
        {sends ? (
          <Press label={busy ? GIVES.goes : WORDS.send} testID="composer.send" disabled={busy} onPress={send} box={[styles.signAt, { marginRight: 10 }]} style={styles.sign}>
            <View style={[styles.send, { backgroundColor: c.accent }]}>{busy ? <OnItsWay /> : <Svg width={18} height={18} viewBox="0 0 18 18"><Path d="M9 15V3.4M3.8 8.4L9 3.2L14.2 8.4" stroke={c.onAccent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>}</View>
          </Press>
        ) : hears ? (
          <GestureDetector gesture={hold}><View testID="gives.note" accessible accessibilityRole="button" accessibilityLabel={GIVES.note} style={[styles.signAt, styles.sign, { marginRight: 10 }]}>
            <Svg width={gives.mic} height={gives.mic} viewBox="0 0 22 22"><Path d="M11 2.6a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5 10.4a6 6 0 0 0 12 0M11 16.4v3" stroke={on ? c.ink : c.sub} strokeWidth={gives.line} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
          </View></GestureDetector>
        ) : null}
      </View>
    </View></GestureDetector>
  );
}

// something of his is on its way to her: a ring that is not whole yet, and turns
function OnItsWay() {
  const { c, still } = useLook();
  return <Animated.View style={spins(gives.goesMs, still)}><Svg width={18} height={18} viewBox="0 0 18 18"><Path d="M9 2.2A6.8 6.8 0 1 1 2.2 9" stroke={c.onAccent} strokeWidth={2} strokeLinecap="round" fill="none" /></Svg></Animated.View>;
}

// while he says a note: how long already, and one thin line that is as long as he is loud
function Note({ away }: { away: boolean }) {
  const { her } = useHer(), { c } = useLook(), [s, setS] = useState(0), loud = useSharedValue(0);
  useEffect(() => { const t = setInterval(() => setS((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  useEffect(() => her.hear({ his: (n) => { loud.value = withTiming(n, { duration: 60 }); }, hers: () => {} }), [her, loud]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.02 + 0.98 * loud.value }] }));
  return (
    <View style={styles.note}>
      <T as="number" allowFontScaling={false} colour="ink">{clock(s)}</T>
      {away ? <T as="body" allowFontScaling={false} colour="sub">{GIVES.cancel}</T> : <Animated.View style={[styles.level, { backgroundColor: c.ink }, line]} />}
    </View>
  );
}
const styles = StyleSheet.create({
  all: { flex: 1, justifyContent: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  signAt: { marginBottom: (bar.height - gives.area) / 2 },
  sign: { width: gives.area, height: gives.area, alignItems: 'center', justifyContent: 'center' },
  send: { width: gives.send, height: gives.send, borderRadius: gives.send / 2, alignItems: 'center', justifyContent: 'center' },
  mirror: { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 },
  menu: { position: 'absolute', left: 0, bottom: '100%', marginBottom: gives.over, paddingVertical: gives.block[0], borderWidth: 1 },
  from: { height: gives.area, paddingHorizontal: gives.block[1], justifyContent: 'center' },
  keeps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: gives.block[1], borderTopWidth: 1 },
  switch: { width: gives.switch[0], height: gives.switch[1], borderRadius: gives.switch[1] / 2, padding: gives.switch[2] },
  knob: { width: gives.switch[1] - 2 * gives.switch[2], height: gives.switch[1] - 2 * gives.switch[2], borderRadius: gives.switch[1] / 2 },
  tiles: { flexDirection: 'row', gap: gives.tileGap, paddingLeft: 22, height: gives.tile[1] },
  tile: { flexShrink: 1 },
  outAt: { position: 'absolute', right: -gives.area / 2, top: -gives.area / 2 },
  out: { width: gives.out, height: gives.out, borderRadius: gives.out / 2, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: gives.tileGap, height: bar.fieldLine },
  level: { flex: 1, height: gives.level, opacity: 0.6, transformOrigin: 'left' },
});
