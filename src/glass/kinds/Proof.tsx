// One quiet line of proof. A touch opens it downward: at most three plain lines of what she did, and the way to the receipt.
import { View } from 'react-native';
import type { Thing } from '../../contract/things.ts';
import { press, sheet, thing } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { Press, T } from '../look.tsx';
import { Fold } from '../places/Fold.tsx';
import { Check } from '../Result.tsx';
import { Words } from '../Words.tsx';

export function Proof({ thing: x, shown, touch }: { thing: Thing & { proof: NonNullable<Thing['proof']> }; shown: boolean; touch: () => void }) {
  const { open, size } = useGlass(), inset = thing.check + thing.checkGap, wide = size.width - 2 * sheet.side - inset;
  return (
    <View style={{ marginTop: thing.proof - press.slop }}>
      <Press testID="proof" label={x.proof.says} onPress={touch} style={{ flexDirection: 'row', gap: thing.checkGap, paddingVertical: press.slop }}><Check high={18} /><T as="caption" style={{ flex: 1 }}>{x.proof.says}</T></Press>
      <Fold open={shown}>
        <View style={{ paddingLeft: inset, paddingBottom: press.slop }}>
          {x.proof.more.slice(0, 3).map((says, i) => <View key={says} style={{ marginTop: i ? thing.line : 0 }}><Words as="quiet" text={says} max={wide} left still /></View>)}
          {x.receipt ? <View style={{ marginTop: thing.more }}><Words testID="to-receipt" as="quiet" text={THING.receipt} max={wide} left still onHandle={() => open(x.id, 'receipt')} /></View> : null}
        </View>
      </Fold>
    </View>
  );
}
