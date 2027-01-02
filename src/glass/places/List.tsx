// A heading of a place and its lines. A line is a sentence of hers: the first sentence in ink, what follows it quieter, on its own line.
import { Children } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { list } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { Press, T, useLook } from '../look.tsx';
import { Words } from '../Words.tsx';
import { twoOf } from './sentence.ts';

// without a label its first line stands where the label would
export function List({ label, first, children }: { label?: string; first?: boolean; children: ReactNode }) {
  const { c } = useLook();
  return (
    <View style={{ marginTop: (first ? 0 : list.head) - (label ? 0 : list.pad) }}>
      {label ? <T as="label" accessibilityRole="header">{label}</T> : null}
      {Children.toArray(children).map((x, i) => <View key={i} style={i ? { borderTopWidth: 1, borderColor: c.line } : null}>{x}</View>)}
    </View>
  );
}
// without onPress it is a plain sentence, and nothing on it answers. right: one small word of hers at its end
export function Line({ says, right, onPress, testID }: { says: string; right?: string; onPress?: () => void; testID?: string }) {
  const { size } = useGlass(), [one, two] = twoOf(says), pad = { paddingVertical: list.pad }, max = size.words - (right ? list.right : 0);
  const words = <><Words as="older" text={one} max={max} left still />{two ? <Words as="older" colour="sub" text={two} max={max} left still /> : null}</>;
  const all = right ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><View>{words}</View><T as="small" colour="accentInk">{right}</T></View> : words;
  return onPress ? <Press label={right ? `${says} ${right}` : says} testID={testID} onPress={onPress} style={pad}>{all}</Press> : <View testID={testID} style={pad}>{all}</View>;
}
