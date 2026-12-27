// The earlier talk, from a pull down on Home: his lines and hers, the newest lowest. No bubbles, no names, and an hour only where a stretch of talk begins. A push up at its newest end
// folds it away, and so does her light.
import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Thing } from '../../contract/things.ts';
import { HANDS } from '../../look/letters.ts';
import { earlier, page } from '../../look/measures.ts';
import { HOME } from '../../look/words.ts';
import type { ThreadItem } from '../../shell/thread.ts';
import { useGlass, useHer } from '../here.ts';
import { Layer } from '../Layer.tsx';
import { Press, T, useLook } from '../look.tsx';
import { Scroll } from '../Scroll.tsx';
import { Bullet } from './Bullet.tsx';
import { kept, stretchesOf } from './days.ts';
import { useGrown } from './Says.tsx';
import { Tile } from './Tile.tsx';

export function Earlier() {
  const { her, now } = useHer(), { size, lay } = useGlass(), l = useLook(), { lines, more, loading } = now.earlier;
  const things = new Map(now.holds.things.map((x) => [x.came.entry ?? x.came.words, x])), became = (x: ThreadItem) => things.get(x.id) ?? things.get(x.text);     // the thing that a line of his became knows that line, or has at least his very words
  return (
    <Layer testID="earlier">
      <Scroll testID="earlier.lines" ground={l.at(page.earlier / size.height)} fromEnd foot onStart={() => { if (more && !loading) her.older(); }} onPast={(edge) => { if (edge === 'end') lay(null); }} inner={{ paddingHorizontal: page.side, paddingBottom: size.above }}>
        {lines.length ? stretchesOf(lines, Date.now()).map((d, n) => (
          <Fragment key={d.lines[0].id}>
            <T as="label" accessibilityRole="header" style={[styles.middle, { marginTop: n ? earlier.day : 0 }]}>{d.name}</T>
            {d.lines.map((x, i) => { const his = d.lines[i - 1]?.who === 'his' ? d.lines[i - 1] : null; return x.who === 'his' ? <His key={x.id} text={x.text} thing={became(x)} /> : <Hers key={x.id} line={x} under={!!his} thing={his ? became(his) : undefined} />; })}
          </Fragment>
        )) : <T as="quiet" style={styles.middle}>{HOME.before}</T>}
      </Scroll>
    </Layer>
  );
}
function His({ text, thing }: { text: string; thing?: Thing }) {
  return <View style={{ marginTop: earlier.apart }}><T as="earlier">{kept(text)}</T>{thing?.came.picture ? <View style={{ marginTop: earlier.under }}><Tile name={thing.title} looks={thing.came.picture} /></View> : null}</View>;
}
// where his line became a thing, its point stands before her answer, and a touch on that opens it
function Hers({ line, under, thing }: { line: ThreadItem; under: boolean; thing?: Thing }) {
  const { open } = useGlass(), high = HANDS.older.line * useGrown(), top = { marginTop: under ? earlier.under : earlier.apart };
  if (!thing) return <T as="older" style={top}>{kept(line.text)}</T>;
  return (
    <Press testID={`became-${thing.id}`} label={line.text} onPress={() => open(thing.id)} box={top} small style={styles.became}>
      <View style={{ height: high, justifyContent: 'center' }}><Bullet tint={thing.tint} size={earlier.point} /></View><T as="older" style={styles.rest}>{kept(line.text)}</T>
    </Press>
  );
}
const styles = StyleSheet.create({ middle: { textAlign: 'center' }, became: { flexDirection: 'row', gap: earlier.pointGap }, rest: { flexShrink: 1 } });
