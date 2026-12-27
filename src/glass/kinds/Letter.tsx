// A letter he showed her: the picture with her light on the line that matters, the one thing to do, and under it the date or the sum. When she has written
// an answer for him, it stands under that as a draft.
import { View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { sheet, shows, thing } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { T } from '../look.tsx';
import { Fold } from '../places/Fold.tsx';
import { Sight } from '../Sight.tsx';
import { Words } from '../Words.tsx';
import { Written } from './Draft.tsx';

export function Letter({ thing: { body: { sight, says, facts, draft } } }: { thing: ThingOf<'letter'> }) {
  const wide = useGlass().size.width - 2 * sheet.side;
  return (
    <View style={{ paddingTop: thing.his }}>
      <Sight sight={sight} label={says} />
      <View style={{ marginTop: shows.under }}><Words testID="letter-says" as="inside" text={says} max={wide} left still /></View>
      {facts?.map(([what, value]) => (
        <View key={what} accessible accessibilityLabel={`${what} ${value}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: shows.factGap, marginTop: shows.step }}>
          <T as="quiet">{what}</T><T as="number" colour="ink" style={shows.fact}>{value}</T>
        </View>
      ))}
      <Fold open={!!draft}><View style={{ paddingTop: shows.under }}>{draft ? <Written {...draft} /> : null}</View></Fold>
    </View>
  );
}
