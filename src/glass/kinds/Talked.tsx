// A talk in two languages, in pairs: what the other one said, and under it the same in his language, in her words. No times.
import { View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { sheet, shows } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { Words } from '../Words.tsx';

export function Talked({ thing: { body: { pairs } } }: { thing: ThingOf<'talked'> }) {
  const wide = useGlass().size.width - 2 * sheet.side;
  return pairs.map(([theirs, his], i) => (
    <View key={i} style={{ marginTop: i ? shows.pairs : 0 }}>
      <Words as="quiet" text={theirs} max={wide} left still />
      <View style={{ marginTop: shows.means }}><Words as="older" text={his} max={wide} left still /></View>
    </View>
  ));
}
