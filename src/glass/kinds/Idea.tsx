// An idea, tested: the title is her verdict. Under it his idea in his words, her reasons with their numbers, and what would change her mind.
import { View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { idea, sheet, thing } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { T } from '../look.tsx';
import { Words } from '../Words.tsx';

export function Idea({ thing: { body } }: { thing: ThingOf<'idea'> }) {
  const wide = useGlass().size.width - 2 * sheet.side;
  return (
    <View>
      <View style={{ marginTop: thing.facts - thing.body }}><Words as="quiet" text={`“${body.his}”`} max={wide} left still /></View>
      {body.reasons.slice(0, 3).map((says, i) => (
        <View key={says} style={{ flexDirection: 'row', marginTop: i ? idea.reason : idea.turns }}>
          <T as="number" allowFontScaling={false} style={{ width: idea.number, lineHeight: 27 }}>{i + 1}</T>
          <Words as="older" text={says} max={wide - idea.number} left still />
        </View>
      ))}
      <View style={{ marginTop: idea.turns }}><Words as="quiet" text={body.turns} max={wide} left still /></View>
    </View>
  );
}
