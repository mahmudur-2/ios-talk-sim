// Three sentences of hers, each with how it stands under it. One that he touches moves up under her light and its lines unfold; the other two sink
// to the foot of the page and stay touchable. The row of her looks stands above them while none is open.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Chapter, Line } from '../../contract/things.ts';
import { chapters as sizes, page } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { Press, T } from '../look.tsx';
import { appear } from '../move.ts';
import { Sentence } from '../places/Sentence.tsx';
import { useTravel } from '../places/travel.ts';
import { Words } from '../Words.tsx';

export const useChapters = () => {
  const [layout, go] = useTravel(), [open, setOpen] = useState<string | null>(null), [leaves, setLeaves] = useState(false);      // leaves: what stood there fades before the page changes
  const turn = (id: string | null) => { if (id === open) return; setLeaves(true); go(() => { setOpen(id); setLeaves(false); }, sizes.goneMs); };
  return { layout, open, leaves, turn };
};

export function Chapters({ all, by, high, children }: { all: readonly Chapter[]; by: ReturnType<typeof useChapters>; high: number; children: ReactNode }) {
  const { layout, open, leaves, turn } = by, one = all.find((c) => c.id === open), fades = { opacity: leaves ? 0 : 1, transitionProperty: 'opacity', transitionDuration: sizes.goneMs } as const;
  const head = (c: Chapter, i: number) => (
    <Animated.View key={c.id} layout={layout} style={{ marginTop: one ? (i > 1 ? sizes.apart : 0) : i ? sizes.apart : sizes.top }}>
      <Animated.View style={{ opacity: one && c !== one ? sizes.sunk : 1, transitionProperty: 'opacity', transitionDuration: page.comesMs }}><Head chapter={c} onPress={() => turn(c === one ? null : c.id)} /></Animated.View>
    </Animated.View>
  );
  return (
    <View style={{ minHeight: high }}>
      {[
        ...(one ? [head(one, 0), <Animated.View key={`lines-${one.id}`} style={appear(page.comesMs, sizes.goneMs)}><Animated.View style={fades}><Lines lines={one.lines} /></Animated.View></Animated.View>, <View key="room" style={{ flexGrow: 1, minHeight: sizes.top }} />]
          : [<Animated.View key="looks" style={appear(page.comesMs)}><Animated.View style={fades}>{children}</Animated.View></Animated.View>]),
        ...all.filter((c) => c !== one).map((c, i) => head(c, one ? i + 1 : i)),
      ]}
    </View>
  );
}

function Head({ chapter: c, onPress }: { chapter: Chapter; onPress: () => void }) {
  const { size } = useGlass();
  return (
    <Press label={`${c.says} ${c.caption}`} testID={`chapter-${c.id}`} onPress={onPress}>
      <Words as="inside" text={c.says} max={size.words} left still />
      <View style={{ marginTop: sizes.state }}><Words as="quiet" text={c.caption} max={size.words} left still /></View>
    </Press>
  );
}

// a small label stands before the first line that has it
function Lines({ lines }: { lines: readonly Line[] }) {
  return lines.map((x, i) => (
    <View key={x.id}>
      {x.under && x.under !== lines[i - 1]?.under ? <T as="label" accessibilityRole="header" style={{ marginTop: sizes.apart }}>{x.under}</T> : null}
      <Sentence line={x} as={x.goes && !x.from ? 'more' : 'older'} above={lines[i - 1]?.under && !x.under ? sizes.apart : sizes.lines} />
    </View>
  ));
}
