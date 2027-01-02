// One line of what is there: a thing of hers, or what she reminds him of. Its name, and under it one quiet sentence. What is alive has a point before it, out in the margin, so that all words begin under each other: it breathes in the thing's own tint
// while she is on it, and in her signal it waits for his yes. Filled: what stands under the first line of a place.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Thing } from '../../contract/things.ts';
import { HANDS } from '../../look/letters.ts';
import { list, page, work } from '../../look/measures.ts';
import { HOLDS, THING } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { Bullet } from '../home/Bullet.tsx';
import { kept } from '../home/days.ts';
import { useGrown } from '../home/Says.tsx';
import { Dim } from '../kinds/Foot.tsx';
import { Press, T, useLook } from '../look.tsx';
import { appear, breathes } from '../move.ts';
import { Words } from '../Words.tsx';
import { underOf, wordsOf } from './work.ts';

export function Row({ says, children, point, testID }: { says: string; children?: ReactNode; point?: ReactNode; testID?: string }) {
  const { size } = useGlass(), high = HANDS.older.line * useGrown();
  return (
    <View testID={testID} style={styles.row}>
      {point ? <View style={[styles.point, { height: high }]}>{point}</View> : null}
      <Words as="older" text={says} free max={size.words} left still />
      {children ? <View style={styles.says}>{children}</View> : null}
    </View>
  );
}
// a touch opens it. Her last step comes in a fade of its own, each time it is another one
export function Job({ thing: x }: { thing: Thing }) {
  const { open } = useGlass(), under = underOf(x), words = wordsOf(x), waits = x.stands === 'yes', on = x.stands === 'now';
  const read = [x.title.replace(/ …$/, ''), words ? `${THING.before}: ${words[0]}. ${THING.after}: ${words[1]}` : under, waits ? HOLDS.waits : ''].filter(Boolean).join('. ');
  return (
    <Dim on={x.touch === 'sent'}>
      <Press testID={`work-${x.id}`} label={read} onPress={() => open(x.id)}>
        <Row says={x.title} point={waits || on ? <Alive thing={x} /> : null}>{under ? <Animated.View key={on ? under : 'says'} style={on ? appear(page.comesMs) : null}><T as="quiet">{kept(under)}</T></Animated.View> : null}</Row>
      </Press>
    </Dim>
  );
}
export function Alive({ thing: x }: { thing: Thing }) {
  const { c, still } = useLook();
  if (x.stands === 'yes') return <View style={[styles.signal, { backgroundColor: c.signal }]} />;
  return <Animated.View style={still ? null : breathes(work.breathMs)}><Bullet tint={x.tint} size={work.point} /></Animated.View>;
}

// some: something is there. Does it come while he is in the place already, it comes in one fade; until then his beginnings stand here (Starts.tsx), a little after the page: her list follows her first line, and
// what is gone again in a blink is never seen
export function Filled({ some, none, children }: { some: boolean; none: ReactNode; children: ReactNode }) {
  const [was] = useState(some);
  return <View style={styles.filled}>{some ? <Animated.View style={was ? null : appear(page.comesMs)}>{children}</Animated.View> : <Animated.View style={appear(page.comesMs, page.comesMs)}>{none}</Animated.View>}</View>;
}
const styles = StyleSheet.create({
  filled: { marginTop: page.below }, row: { paddingVertical: list.pad }, says: { marginTop: work.says },
  point: { position: 'absolute', left: -(work.point + work.pointGap), top: list.pad, width: work.point, justifyContent: 'center', alignItems: 'center' },
  signal: { width: work.point, height: work.point, borderRadius: work.point / 2 },
});
