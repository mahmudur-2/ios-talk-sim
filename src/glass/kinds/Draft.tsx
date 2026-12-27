// A draft: to whom, and the text. The words in the block are his to be, so they stand in the look's letters and not in hers.
import { View } from 'react-native';
import type { Bodies, ThingOf } from '../../contract/things.ts';
import { draft, sheet } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { T, useLook } from '../look.tsx';
import { Block } from '../places/Block.tsx';
import { Words } from '../Words.tsx';
import { Turn } from './Turn.tsx';

export const Draft = ({ thing }: { thing: ThingOf<'draft'> }) => <Written {...thing.body} />;

export function Written({ to, text, says }: Bodies['draft']) {
  const { c } = useLook(), wide = useGlass().size.width - 2 * sheet.side;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: draft.gap, marginBottom: draft.gap }}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: draft.face, height: draft.face, borderRadius: draft.face / 2, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><T as="small" colour="ink">{/\p{Lu}/u.exec(to)?.[0] ?? to[0]}</T></View>
        <T as="quiet" colour="ink">{`${THING.to} ${to}`}</T>
      </View>
      <Block>{(inset) => <Turn by={text}><View testID="draft-text"><Words as="body" text={text} max={wide - inset} left still /></View></Turn>}</Block>
      {says ? <T as="quiet" style={{ marginTop: draft.under }}>{says}</T> : null}
    </View>
  );
}
