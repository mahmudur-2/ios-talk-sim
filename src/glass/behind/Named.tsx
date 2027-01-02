// He calls her by her name and the phone hears it by itself: his switch for that, on the page about her, and under it what it means, or why it does not hear now. Nothing of it stands here where this
// phone or her server cannot do it.
import { View } from 'react-native';
import { chapters, page, sheet } from '../../look/measures.ts';
import { NAMED } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Words } from '../Words.tsx';

export function Named() {
  const { her, now } = useHer(), { size } = useGlass(), is = now.hark, wide = Math.min(size.words, size.width - 2 * sheet.side);
  if (!is) return null;
  return (
    <View style={{ marginTop: chapters.top }}>
      <Words testID="named" as="older" colour="ink" text={is.on ? NAMED.on(her.name) : NAMED.off(her.name)} max={wide} left still onHandle={() => her.named(!is.on)} />
      <View style={{ marginTop: page.quiet }}><Words testID="named-under" as="caption" text={is.on ? (is.rests && NAMED.rests[is.rests]) ?? NAMED.onUnder : NAMED.offUnder} max={wide} left still /></View>
    </View>
  );
}
