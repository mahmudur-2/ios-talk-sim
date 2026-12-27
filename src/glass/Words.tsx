// A sentence of hers (or his line): the words arrive one after another, in lines that end evenly. First they are drawn unseen, to learn how
// wide each is. [Square brackets] make a handle: words he can touch, underlined; onHandle gets its number. (free: they are only brackets.) Read aloud, the sentence is one
// thing, and each handle after it is one link. live: this is what she says now; its newest word has the look's live colour until another comes.
import { useMemo, useRef, useState } from 'react';
import type { TextStyle } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { HANDS } from '../look/letters.ts';
import type { HandId } from '../look/letters.ts';
import { page, press } from '../look/measures.ts';
import type { Colors } from '../look/themes.ts';
import { balanced } from './balance.ts';
import { atoms, handlesOf, plain, tied } from './handles.ts';
import { thin } from './light/paint.ts';
import { useLook } from './look.tsx';
import { rise, turns, word } from './move.ts';

const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

type Props = { as: HandId; text: string; free?: boolean; max: number; colour?: keyof Colors; left?: boolean; gap?: number; still?: boolean; live?: boolean; after?: number; onHandle?: (n: number) => void; testID?: string };
export function Words({ as, text, free = false, max, colour, left = false, gap = page.wordGapMs, still = false, live, after = 0, onHandle, testID }: Props) {
  const l = useLook(), style = colour ? [l.text(as), { color: l.c[colour] }] : l.text(as), words = useMemo(() => atoms(text, free), [text, free]);
  const seen = useRef<{ text: string; wide: number[] }>({ text: '', wide: [] }), [measured, setMeasured] = useState<{ text: string; wide: number[] } | null>(null), [down, setDown] = useState<number | null>(null);
  const learn = (i: number, w: number) => {
    if (seen.current.text !== text) seen.current = { text, wide: [] };
    seen.current.wide[i] = w;
    if (Object.keys(seen.current.wide).length === words.length + 1) setMeasured({ text, wide: seen.current.wide.slice() });
  };
  const wide = measured?.text === text ? measured.wide : null, space = wide ? wide[wide.length - 1] : 0, lines = useMemo(() => (wide ? balanced(wide.slice(0, -1), wide[wide.length - 1], max, tied(words)) : []), [wide, max, words]);
  if (!wide) {
    return (
      <View key={text} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', flexWrap: 'wrap', opacity: 0, maxWidth: max }}>
        {[...words.map((w) => w.map((p) => p.t).join('')), '\u00a0'].map((w, i) => <Text key={i} maxFontSizeMultiplier={page.grows} style={style} onLayout={(e) => learn(i, e.nativeEvent.layout.width)}>{w}</Text>)}
      </View>
    );
  }
  const links = onHandle && !free ? handlesOf(text) : [], first = (h: number) => words.findIndex((w) => w.some((p) => p.h === h));   // a handle's first word speaks for all of it
  const arrives = (i: number) => (still ? null : l.still ? rise(0, page.stillMs, after) : word(l.d.ahead[l.mode], after + gap * i)), ink = l.c[colour ?? HANDS[as].colour], bright = l.d.live[l.mode];
  const newest = (i: number): TextStyle | null => (live === undefined || still || l.still ? null : i < words.length - 1 ? (turns(bright, ink, after + gap * (i + 1)) as TextStyle) : ({ color: live ? bright : ink, transitionProperty: 'color', transitionDuration: page.quickMs } as TextStyle));
  return (
    <View style={{ alignItems: left ? 'flex-start' : 'center' }}>
      <View testID={testID} pointerEvents="none" accessible accessibilityRole="text" accessibilityLabel={free ? text : plain(text)} style={StyleSheet.absoluteFill} />
      {lines.map((line, k) => (
        <View key={k} style={{ flexDirection: 'row' }}>
          {line.map((i, j) => (
            <Animated.View key={i} style={[{ flexDirection: 'row', maxWidth: max }, j ? { marginLeft: space } : null, arrives(i)]}>
              {words[i].map((p, n) => {
                if (p.h === null || !onHandle) return <Animated.Text key={n} {...HIDDEN} maxFontSizeMultiplier={page.grows} style={[style, left ? styles.wide : styles.middle, newest(i)]}>{p.t}</Animated.Text>;
                const h = p.h, before = j > 0 && n === 0 && words[line[j - 1]].at(-1)!.h === h;       // the line under a handle also runs under its spaces
                return (
                  <Pressable key={n} testID={testID && i === first(h) ? `${testID}-${h}` : undefined} {...(i === first(h) ? { accessibilityRole: 'link' as const, accessibilityLabel: links[h] } : { accessible: false, ...HIDDEN })} hitSlop={press.slop} onPress={() => onHandle(h)} onPressIn={() => setDown(h)} onPressOut={() => setDown(null)} style={{ opacity: down === h ? 0.6 : 1 }}>
                    <Text maxFontSizeMultiplier={page.grows} style={[style, { color: l.c.accentInk }]}>{p.t}</Text>
                    <View style={styles.reach} />
                    <View style={{ position: 'absolute', left: before ? -space : 0, right: 0, bottom: Math.round((l.text(as).lineHeight as number) * 0.1), height: 1, backgroundColor: thin(l.c.accent, 0.3) }} />
                  </Pressable>
                );
              })}
            </Animated.View>
          ))}
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({ wide: { minWidth: 0 }, middle: { minWidth: 0, textAlign: 'center' }, reach: { position: 'absolute', left: -press.slop / 2, right: -press.slop / 2, top: -press.slop, bottom: -press.slop } });   // also where hitSlop counts for nothing (a browser)
