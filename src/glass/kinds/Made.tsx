// A thing she made, as its picture: as wide as the sheet, and where it is a long page its upper part. A touch opens the page itself (Itself.tsx), which is fetched as soon as he looks at the picture.
import { useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { made, page, sheet, shows } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { thin } from '../light/paint.ts';
import { Press, useLook } from '../look.tsx';
import { Picture } from '../Picture.tsx';
import { Words } from '../Words.tsx';
import type { From } from './Itself.tsx';

export function Made({ thing: { title, open, body: { sight, says } }, opens }: { thing: ThingOf<'made'>; opens?: (from: From) => void }) {
  const l = useLook(), { her } = useHer(), { size } = useGlass(), at = useRef<ComponentRef<typeof View>>(null), wide = size.width - 2 * sheet.side, whole = Math.round(wide * sight.high), high = Math.min(whole, made.high), round = Math.min(l.shape.block, high / 4), file = open?.what === 'page' ? open.file : null;
  useEffect(() => { if (file) void her.file?.(file); }, [her, file]);
  // measured under his finger it is a little smaller than it rests: its middle is the same
  const touched = () => at.current?.measureInWindow((x, y, w, h) => opens?.({ x: x + (w - wide) / 2, y: y + (h - high) / 2, wide, high }));
  const picture = (
    <View ref={at} collapsable={false} style={{ width: wide, height: high, borderRadius: round, overflow: 'hidden' }}>
      <Picture name={sight.picture} width={wide} height={whole} corners={0} label={title} />
      {high < whole ? <View pointerEvents="none" style={[styles.more, { backgroundImage: `linear-gradient(to bottom, ${thin(l.ground, 0)}, ${l.ground})` } as ViewStyle]} /> : null}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: round, borderWidth: 1, borderColor: l.c.line }]} />
    </View>
  );
  return (
    <View>
      {file && opens ? <Press testID="made" label={`${title}. ${THING.page}`} onPress={touched}>{picture}</Press> : picture}
      {says ? <View style={{ marginTop: shows.under }}><Words testID="made-says" as="older" text={says} max={wide} left still /></View> : null}
    </View>
  );
}
const styles = StyleSheet.create({ more: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2 * page.fade } });
