// How every place begins: her first line, the quiet line under it, and what the place holds, all of it scrolling under the bar. While they talk
// it steps back to 70 %, and it clears under what they say, so that no two sentences lie on each other.
import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { list, page } from '../../look/measures.ts';
import { useGlass, useHer } from '../here.ts';
import { thin } from '../light/paint.ts';
import { useLook } from '../look.tsx';
import { Scroll } from '../Scroll.tsx';
import { Words } from '../Words.tsx';

type Props = { id: string; first: string; second?: string | null; third?: string; onFirst?: (handle: number) => void; onSecond?: (handle: number) => void; onThird?: () => void; children?: ReactNode };
export function Page({ id, first, second, third, onFirst, onSecond, onThird, children }: Props) {
  const { now } = useHer(), { size, writing } = useGlass(), l = useLook(), back = now.open || writing, said = useRef(false), high = size.above + list.words + list.fades, up = (px: number) => l.at(1 - px / size.height);
  said.current = back && (said.current || !!(now.his || now.her.length || now.note));            // her last words stay until his next line is there
  return (
    <View style={{ flex: 1 }}>
      <Animated.View testID={`place-${id}`} style={{ flex: 1, opacity: back ? page.dim : 1, transitionProperty: 'opacity', transitionDuration: page.comesMs } as ViewStyle}>
        <Scroll ground={l.at(size.top / size.height)} foot style={{ marginTop: size.top }} inner={{ paddingTop: page.first, paddingHorizontal: page.side, paddingBottom: size.above }}>
          <Words as="says" text={first} max={page.place} left still onHandle={onFirst} testID={`${id}-first`} />
          {second ? <View style={{ marginTop: page.quiet }}><Words as="quiet" text={second} max={page.place} left still onHandle={onSecond} testID={`${id}-second`} /></View> : null}
          {third ? <View style={{ marginTop: page.quiet }}><Words as="quiet" text={third} max={page.place} left still onHandle={onThird} testID={`${id}-third`} /></View> : null}
          {children ? <View style={{ marginTop: page.below }}>{children}</View> : null}
        </Scroll>
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: high, opacity: said.current ? 1 : 0, transitionProperty: 'opacity', transitionDuration: page.comesMs, backgroundImage: `linear-gradient(to bottom, ${thin(up(high), 0)}, ${up(high - list.fades)} ${Math.round((100 * list.fades) / high)}%, ${l.at(1)})` } as ViewStyle} />
    </View>
  );
}
