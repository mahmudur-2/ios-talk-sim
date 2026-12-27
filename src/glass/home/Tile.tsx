// A picture or a file that he gave her, small: the picture itself, or the file's name in two lines. A name may make its tile wider: no word of it breaks.
import { View } from 'react-native';
import { gives } from '../../look/measures.ts';
import { T, useLook } from '../look.tsx';
import { Picture } from '../Picture.tsx';

export function Tile({ name, looks }: { name: string; looks?: string }) {
  const { c, shape } = useLook(), [width, height] = gives.tile, corners = Math.min(shape.block, gives.corners);
  if (looks) return <Picture name={looks} width={width} height={height} corners={corners} label={name} />;
  return <View accessible accessibilityLabel={name} style={{ minWidth: width, maxWidth: gives.wide, height, borderRadius: corners, backgroundColor: c.soft, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: gives.tileGap }}><T as="caption" allowFontScaling={false} numberOfLines={2}>{name}</T></View>;
}
