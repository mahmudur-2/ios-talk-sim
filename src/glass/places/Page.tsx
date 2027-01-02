// How every place begins: her first line, the quiet line under it, and what the place holds, all of it scrolling under the bar. While they talk
// it steps back to 70 %, and it clears under what they say, so that no two sentences lie on each other. The ground stays clear for as long as something of
// the talk stands there. Where that outlasts the talk, with a note of hers or after what he wrote, his next touch on the page takes it away, a scroll too:
// he has turned to the page, and it is all his again. beside: what stands at the right of her first line; it makes room for her small light while he writes. stays: what they talk about stands
// on the page itself, so it does not step back.
import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { GestureResponderEvent, ViewStyle } from 'react-native';
import { Platform, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { HANDS } from '../../look/letters.ts';
import { gives, list, page } from '../../look/measures.ts';
import { useGlass, useHer } from '../here.ts';
import { stands } from '../home/exchange.ts';
import { useGrown } from '../home/Says.tsx';
import { thin } from '../light/paint.ts';
import { useLook } from '../look.tsx';
import { Scroll } from '../Scroll.tsx';
import { Words } from '../Words.tsx';

type Props = { id: string; first: string; second?: string | null; third?: string; onFirst?: (handle: number) => void; onSecond?: (handle: number) => void; onThird?: () => void; beside?: ReactNode; stays?: boolean; children?: ReactNode };
export function Page({ id, first, second, third, onFirst, onSecond, onThird, beside, stays, children }: Props) {
  const { now, exchange, turned } = useHer(), { size, writing } = useGlass(), l = useLook(), grown = useGrown(), back = !stays && (now.open || writing), clear = stands(exchange, now.note), high = size.above + list.words * grown + list.fades, up = (px: number) => l.at(1 - px / size.height);
  // what has cleared away cannot be touched either: in Teach one of those lines opens her ear. The list under that finger scrolls all the same
  const under = useRef(false), unseen = (e: GestureResponderEvent) => (under.current = clear && e.nativeEvent.pageY > size.height - high + list.fades / 2);
  const web = Platform.OS === 'web' ? { onTouchEndCapture: (e: GestureResponderEvent) => { if (under.current && e.cancelable) e.preventDefault(); } } : null;   // a browser's press is a click of its own, that asks nobody for the touch
  // the outer one hears of every touch that comes down on the page and takes none; what it does waits until the touch has found its place
  return (
    <View style={{ flex: 1 }} onStartShouldSetResponderCapture={() => { setTimeout(turned, 0); return false; }}>
      <Animated.View testID={`place-${id}`} style={{ flex: 1, opacity: back ? page.dim : 1, transitionProperty: 'opacity', transitionDuration: page.comesMs } as ViewStyle}>
        <Scroll ground={l.at(size.top / size.height)} foot style={{ marginTop: size.top }} inner={{ paddingTop: page.first, paddingHorizontal: page.side, paddingBottom: size.above }}>
          <View onStartShouldSetResponderCapture={unseen} {...web}>
            <Words as="says" text={first} max={page.place} left still onHandle={onFirst} testID={`${id}-first`} />
            {second ? <View style={{ marginTop: page.quiet }}><Words as="quiet" text={second} max={page.place} left still onHandle={onSecond} testID={`${id}-second`} /></View> : null}
            {third ? <View style={{ marginTop: page.quiet }}><Words as="quiet" text={third} max={page.place} left still onHandle={onThird} testID={`${id}-third`} /></View> : null}
            {children ? <View style={{ marginTop: page.below }}>{children}</View> : null}
            {beside ? <Animated.View pointerEvents={writing ? 'none' : 'box-none'} style={{ position: 'absolute', right: 0, top: (HANDS.says.line * grown - gives.area) / 2, opacity: writing ? 0 : 1, transitionProperty: 'opacity', transitionDuration: page.comesMs } as ViewStyle}>{beside}</Animated.View> : null}
          </View>
        </Scroll>
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: high, opacity: clear ? 1 : 0, transitionProperty: 'opacity', transitionDuration: page.comesMs, backgroundImage: `linear-gradient(to bottom, ${thin(up(high), 0)}, ${up(high - list.fades)} ${Math.round((100 * list.fades) / high)}%, ${l.at(1)})` } as ViewStyle} />
    </View>
  );
}
