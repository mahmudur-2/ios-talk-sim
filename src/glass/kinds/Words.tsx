// His own words, clean, with nothing dropped, and under them what she heard in them. A touch on a line of hers asks whose it is: she takes it, and a
// point is born from the line and travels into her light; or he tells her to leave it, and the line folds away.
import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { heard, sheet, thing } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Press, T } from '../look.tsx';
import { Fold } from '../places/Fold.tsx';
import { Check } from '../Result.tsx';
import { Words } from '../Words.tsx';

export function HisWords({ thing: { body, tint } }: { thing: ThingOf<'words'> }) {
  const [at, setAt] = useState<string | null>(null);
  return (
    <View>
      {body.his.map((p, i) => <T key={i} as="clean" style={i ? { marginTop: heard.paragraph } : null}>{p}</T>)}
      {body.heard.length ? <T as="label" accessibilityRole="header" style={{ marginTop: heard.label }}>{THING.heard}</T> : null}
      {body.heard.slice(0, 4).map((x) => <Heard key={x.id} line={x} tint={tint} open={at === x.id} touch={() => setAt(at === x.id ? null : x.id)} />)}
    </View>
  );
}

function Heard({ line, tint, open, touch }: { line: ThingOf<'words'>['body']['heard'][number]; tint: ThingOf<'words'>['tint']; open: boolean; touch: () => void }) {
  const { her } = useHer(), { fly, size } = useGlass(), [taken, setTaken] = useState(false), [left, setLeft] = useState(false), born = useRef<ComponentRef<typeof View>>(null), yours = taken || line.yours;
  const take = () => { setTaken(true); touch(); void fly(born, 'home', tint, { gathers: true }).then(() => her.act({ on: line.id, does: 'yours' })); };
  return (
    <Fold open={!left} onFolded={() => her.act({ on: line.id, does: 'leave' })}>
      <View style={{ paddingTop: heard.line }}>
        <Press testID={`heard-${line.id}`} label={line.says} value={yours ? THING.yours : undefined} disabled={yours} onPress={touch}><View ref={born} collapsable={false}><Words as="older" text={line.says} max={size.width - 2 * sheet.side} left still /></View></Press>
        <Fold open={open && !yours}>
          <View style={{ flexDirection: 'row', gap: heard.apart, paddingTop: heard.words }}>
            <Press small testID={`yours-${line.id}`} label={THING.yours} onPress={take}><T as="small" colour="ink">{THING.yours}</T></Press>
            <Press small testID={`leave-${line.id}`} label={THING.leave} onPress={() => setLeft(true)}><T as="small">{THING.leave}</T></Press>
          </View>
        </Fold>
        <Fold open={!!yours}><View style={{ flexDirection: 'row', gap: thing.checkGap, paddingTop: thing.line }}><Check high={18} /><T as="caption">{THING.yours}</T></View></Fold>
      </View>
    </Fold>
  );
}
