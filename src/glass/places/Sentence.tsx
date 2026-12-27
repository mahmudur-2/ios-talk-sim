// A sentence of hers that he can change (contract/things.ts, Line). A handle with two states turns over at a touch; one with more unfolds them
// as a row of words. His words stand at once, and she sends the sentence anew. What he takes away melts, and the others close the gap.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Line } from '../../contract/things.ts';
import type { HandId } from '../../look/letters.ts';
import { line as sizes, page } from '../../look/measures.ts';
import type { Colors } from '../../look/themes.ts';
import { TAUGHT } from '../../look/words.ts';
import { handlesOf } from '../handles.ts';
import { useGlass, useHer } from '../here.ts';
import { Press, T } from '../look.tsx';
import { Words } from '../Words.tsx';
import { Fold } from './Fold.tsx';
import { useGone } from './gone.ts';
import { other, saying } from './sentence.ts';

// under: what stands under it while no row of words does. above: its distance to the line before it, which goes with it when it melts; middle: centred, as her names are
export function Sentence({ line, as = 'older', colour, middle = false, above = 0, under }: { line: Line; as?: HandId; colour?: keyof Colors; middle?: boolean; above?: number; under?: ReactNode }) {
  const { her } = useHer(), { size } = useGlass(), [mine, setMine] = useState<{ of: Line; says: string } | null>(null), [row, setRow] = useState<number | null>(null), [from, setFrom] = useState(false);
  const says = mine?.of === line ? mine.says : line.says, now = handlesOf(says), gone = useGone(() => her.act({ on: line.id, does: 'gone' })), waits = gone.is === 'waits', id = `line-${line.id}`, max = middle ? page.more : size.words;
  const choose = (n: number, words: string) => { setRow(null); if (words === now[n]) return; setMine({ of: line, says: saying(says, n, words) }); her.act({ on: line.id, does: 'choose', with: words }); };
  const touched = (n: number) => {
    const two = other(line, says, n);
    if (two) choose(n, two); else if (line.choices?.[n]) setRow(row === n ? null : n); else her.act({ on: line.id, does: 'touch', with: now[n] });
  };
  const side = !!line.goes && !line.from, words = <Words testID={id} as={as} colour={line.quiet ? 'sub' : colour} text={says} max={side ? max - sizes.goes - 44 : max} left={!middle} still onHandle={now.length ? touched : undefined} />;
  return (
    <Fold open={gone.is !== 'leaves'} onFolded={gone.told}>
      <View style={{ paddingTop: above, alignItems: middle ? 'center' : undefined }}>
        <Animated.View style={{ opacity: waits ? sizes.dims : 1, transitionProperty: 'opacity', transitionDuration: page.comesMs }}>
          {line.from ? <Press label={line.says} testID={`${id}-from`} onPress={() => setFrom(!from)}>{words}</Press>
            : side ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><View>{words}</View><Press label={line.goes} testID={`${id}-goes`} small onPress={gone.now}><T as="small" colour="accentInk">{line.goes}</T></Press></View> : words}
        </Animated.View>
        {line.captions?.map((x) => <View key={x} style={{ marginTop: sizes.caption }}><Words as="caption" text={x} max={max} left={!middle} still /></View>)}
        <Fold open={row !== null}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: middle ? 'center' : 'flex-start', columnGap: sizes.words, rowGap: sizes.rows, paddingTop: sizes.under, paddingBottom: sizes.caption, maxWidth: max }}>
            {row === null ? null : line.choices?.[row]?.map((w) => <Press key={w} label={w} small testID={`${id}-to-${w.replaceAll(' ', '-')}`} onPress={() => choose(row, w)}><T as="choice" colour={w === now[row] ? 'ink' : 'sub'}>{w}</T></Press>)}
          </View>
        </Fold>
        {under ? <Fold open={row === null}>{under}</Fold> : null}
        {line.from ? (
          <Fold open={from || waits}>
            <View style={{ paddingTop: sizes.from, alignItems: 'flex-start' }}>
              <Animated.View style={{ opacity: waits ? sizes.dims : 1, transitionProperty: 'opacity', transitionDuration: page.comesMs }}><T as="quiet">{`“${line.from}”`}</T></Animated.View>
              {line.goes ? <Press label={waits ? TAUGHT.undo : line.goes} testID={`${id}-goes`} small onPress={waits ? gone.undo : gone.let} style={{ marginTop: sizes.under, marginBottom: sizes.caption }}><T as="small" colour={waits ? 'accentInk' : 'sub'}>{waits ? TAUGHT.undo : line.goes}</T></Press> : null}
            </View>
          </Fold>
        ) : null}
      </View>
    </Fold>
  );
}
