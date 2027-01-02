// A picture or a file that he gave her, small: the picture itself, or the file's name in two lines. A name may make its tile wider: no word of it breaks. shut: it is private, and a small lock on it says so.
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { gives } from '../../look/measures.ts';
import { GIVES } from '../../look/words.ts';
import { T, useLook } from '../look.tsx';
import { Picture } from '../Picture.tsx';

export function Tile({ name, looks, shut }: { name: string; looks?: string; shut?: boolean }) {
  const { c, shape } = useLook(), [width, height] = gives.tile, corners = Math.min(shape.block, gives.corners);
  const tile = looks ? <Picture name={looks} width={width} height={height} corners={corners} label={name} />
    : <View accessible accessibilityLabel={name} style={{ minWidth: width, maxWidth: gives.wide, height, borderRadius: corners, backgroundColor: c.soft, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: gives.tileGap }}><T as="caption" allowFontScaling={false} numberOfLines={2}>{name}</T></View>;
  if (!shut) return tile;
  return (
    <View>
      {tile}
      <View accessible accessibilityLabel={GIVES.private} style={{ position: 'absolute', left: -gives.lock / 3, bottom: -gives.lock / 3, width: gives.lock, height: gives.lock, borderRadius: gives.lock / 2, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={10} height={10} viewBox="0 0 10 10"><Path d="M2 4.6H8V8.6H2ZM3.4 4.6V3.2A1.6 1.6 0 0 1 6.6 3.2V4.6" stroke={c.page} strokeWidth={1.2} strokeLinejoin="round" fill="none" /></Svg>
      </View>
    </View>
  );
}
