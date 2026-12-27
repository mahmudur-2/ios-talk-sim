// In her hands: the last three steps of the work as they truly happened, the newest on top. A new one arrives from above and the oldest leaves.
import { View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { page, sheet, steps } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { useLook } from '../look.tsx';
import { rise } from '../move.ts';
import { way } from '../places/travel.ts';
import { Words } from '../Words.tsx';

export function Steps({ all }: { all: readonly string[] }) {
  const l = useLook(), wide = useGlass().size.width - 2 * sheet.side;
  return (
    <View accessibilityLiveRegion="polite">
      {all.slice(0, steps.shown).map((says, i) => (
        <Animated.View key={says} testID={`step-${i}`} layout={l.still ? undefined : way(l.t.motion.move)} exiting={FadeOut.duration(page.leavesMs)} style={{ paddingBottom: steps.gap }}>
          <Animated.View style={{ opacity: steps.dims[i], transitionProperty: 'opacity', transitionDuration: page.comesMs }}>
            <Animated.View style={rise(l.still ? 0 : -steps.rise, page.comesMs)}><Words as="more" colour="ink" text={says} max={wide} left still /></Animated.View>
          </Animated.View>
        </Animated.View>
      ))}
    </View>
  );
}
