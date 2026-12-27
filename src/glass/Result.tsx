// A result that stays: a small check and what happened, and, where it can truly be undone, the one word that undoes it.
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { looks, page, thing } from '../look/measures.ts';
import { THING } from '../look/words.ts';
import { useGlass } from './here.ts';
import { useLook } from './look.tsx';
import { appear } from './move.ts';
import { Words } from './Words.tsx';

// the small check before something that is so. high: the line it stands beside
export function Check({ high = 21 }: { high?: number }) {
  const { c } = useLook();
  return <View style={{ height: high, justifyContent: 'center' }}><Svg width={thing.check} height={thing.check} viewBox="0 0 14 14"><Path d="M2.5 7.6L5.6 10.7L11.5 3.9" stroke={c.ok} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></View>;
}

export function Result({ says, onUndo, testID }: { says: string; onUndo?: () => void; testID?: string }) {
  const { size } = useGlass();
  return (
    <Animated.View style={[{ flexDirection: 'row', gap: looks.dotGap }, appear(page.comesMs)]}>
      <Check />
      <Words testID={testID} as="quiet" colour="ink" text={onUndo ? `${says}  [${THING.undo}]` : says} max={size.words - 30} left still onHandle={onUndo} />
    </Animated.View>
  );
}
