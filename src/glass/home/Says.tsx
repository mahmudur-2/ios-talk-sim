// What she says, on Home and in a place: sentence after sentence, each word after the one before. Longer than four lines, only its first
// sentence stands there, and a handle leads to the whole. A touch on her words finishes them at once; one on words that have arrived is onRest.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { HANDS } from '../../look/letters.ts';
import { page, talked } from '../../look/measures.ts';
import type { Colors } from '../../look/themes.ts';
import { TALKED } from '../../look/words.ts';
import { atoms } from '../handles.ts';
import { useGlass } from '../here.ts';
import { vanish } from '../move.ts';
import { Words } from '../Words.tsx';

// how much larger the phone draws what he reads as sentences
export const useGrown = () => Math.min(page.grows, Math.max(1, useWindowDimensions().fontScale || 1));

// free: her own words, no sentence of the app: a bracket is a bracket, and her line breaks are kept; whole: all of it as she wrote it, for the handle
// speaks: she is at it now, so the newest word has the look's live colour; old: an older line keeps no handle; there: it has arrived before; waits: ms before the first word, so that his line has gone from there; onLines: how many lines it takes; onArrived: the last word stands there
type Props = { lines: readonly string[]; free?: boolean; whole?: string; speaks?: boolean; live?: boolean; old?: boolean; there?: boolean; waits?: number; colour?: keyof Colors; onLines?: (n: number) => void; onArrived?: () => void; onHandle?: (n: number) => void; onRest?: () => void; testID?: string };
export function Says({ lines: says, free = false, whole, speaks = false, live = true, old = false, there = false, waits: pause = 0, colour, onLines, onArrived, onHandle, onRest, testID }: Props) {
  const lines = free ? says.flatMap((s) => s.split(/\s*\n\s*/).filter(Boolean)) : says;
  const { size, lay } = useGlass(), high = HANDS.says.line * useGrown(), [long, setLong] = useState(false), [first, setFirst] = useState(0), [atOnce, setAtOnce] = useState(there), [arrived, setArrived] = useState(false);
  // a sentence waits until the one before it has arrived
  const waits = useRef<Record<string, number>>({}), ends = useRef({ first: 0, last: 0 }), begun = useRef(Date.now() + pause);
  const after = (key: string, text: string, from: number) => {
    if (waits.current[key] === undefined) {
      const now = Date.now(), at = Math.max(now, begun.current, from);
      waits.current[key] = at - now;
      ends.current.last = at + page.wordGapMs * atoms(text, free).length;
      if (key === '0') ends.current.first = ends.current.last;
    }
    return waits.current[key];
  };
  const one = (text: string, i: number) => <Words key={`${i} ${text}`} testID={i ? undefined : testID} as="says" text={text} free={free} max={size.words} colour={colour} still={atOnce} live={live ? !arrived && !long && i === lines.length - 1 : undefined} after={after(`${i}`, text, ends.current.last)} onHandle={onHandle} />;
  useEffect(() => {
    if (speaks) return;
    const t = setTimeout(() => { setArrived(true); onArrived?.(); }, Math.max(0, ends.current.last - Date.now()) + page.wordMs);
    return () => clearTimeout(t);
  }, [speaks, lines.length]);
  return (
    <Pressable accessible={false} onPress={() => { if (arrived || atOnce) onRest?.(); else setAtOnce(true); }} style={styles.middle} onLayout={(e) => { const n = Math.round(e.nativeEvent.layout.height / high); if (n > talked.lines && lines.length > 1) setLong(true); onLines?.(n); }}>
      <View style={styles.middle} onLayout={(e) => setFirst(e.nativeEvent.layout.height)}>{lines.slice(0, 1).map(one)}</View>
      {long && !old ? <Words testID="whole" as="says" text={TALKED.whole} max={size.words} still={atOnce} live={live ? !arrived : undefined} after={after('whole', TALKED.whole, ends.current.first)} onHandle={() => lay('answer', whole ?? lines.join(' '))} /> : null}
      <Animated.View pointerEvents={long ? 'none' : 'box-none'} accessibilityElementsHidden={long} importantForAccessibility={long ? 'no-hide-descendants' : 'auto'} style={[styles.middle, long ? [styles.rest, { top: first }, vanish(talked.hidesMs)] : null]}>{lines.slice(1).map((s, i) => one(s, i + 1))}</Animated.View>
    </Pressable>
  );
}
const styles = StyleSheet.create({ middle: { alignItems: 'center' }, rest: { position: 'absolute', left: 0, right: 0 } });
