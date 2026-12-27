// What she read of a link or a program he gave her, before he says yes to it.
import { View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { page, sheet, taught } from '../../look/measures.ts';
import { TAUGHT } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { T } from '../look.tsx';
import { Words } from '../Words.tsx';

export function Offer({ thing: { body } }: { thing: ThingOf<'offer'> }) {
  const wide = useGlass().size.width - 2 * sheet.side;
  return (
    <View>
      <T as="label" accessibilityRole="header">{TAUGHT.read}</T>
      <View style={{ marginTop: page.quiet }}><Words as="inside" text={body.read} max={wide} left still /></View>
      <T as="quiet" style={{ marginTop: taught.rules }}>{TAUGHT.wants}</T>
      {body.wants.slice(0, 3).map((w) => <View key={w} style={{ marginTop: taught.says }}><Words as="quiet" colour="ink" text={w} max={wide} left still /></View>)}
      <View style={{ marginTop: taught.rules }}><Words as="older" text={body.leaves} max={wide} left still /></View>
    </View>
  );
}
