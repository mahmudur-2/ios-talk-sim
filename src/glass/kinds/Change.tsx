// A change: what stood there before, and what stands there after it. What is the same in both is quiet, so that the words that changed are what he sees; a picture stands beside the other one where both
// are tall, else under it.
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { Shown, ThingOf } from '../../contract/things.ts';
import { change, page, sheet, thing } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { thin } from '../light/paint.ts';
import { T, useLook } from '../look.tsx';
import { Picture } from '../Picture.tsx';
import { Block } from '../places/Block.tsx';
import { Words } from '../Words.tsx';
import { Bars } from './Answer.tsx';
import { changedLines } from './changed.ts';
import type { Parts } from './changed.ts';

export function Change({ thing: { title, tint, body: { text, rows, before, after } } }: { thing: ThingOf<'change'> }) {
  const wide = useGlass().size.width - 2 * sheet.side, { c } = useLook(), tall = 'picture' in before && 'picture' in after && before.high > 1 && after.high > 1, half = (wide - change.apart) / 2;
  const [was, is] = 'words' in before && 'words' in after ? changedLines(before.words, after.words) : [];
  const drawn = (s: Shown, room: number, name: string, lines?: readonly Parts[], old?: boolean): ReactNode => ('words' in s ? <Lines lines={lines ?? s.words.map((w): Parts => [w, '', ''])} old={old} /> : <Picture name={s.picture} width={room} height={Math.min(change.high, Math.round(room * s.high))} label={`${title}. ${name}`} />);
  const one = (name: string, node: ReactNode, style?: object) => <View style={style}><T as="label" accessibilityRole="header" style={{ marginBottom: change.under }}>{name}</T>{node}</View>;
  return (
    <View>
      {text ? <View style={{ marginBottom: thing.body }}><Words as="inside" text={text} max={wide} left still /></View> : null}
      {rows ? <View style={{ marginBottom: thing.body }}><Bars rows={rows} tint={tint} /></View> : null}
      {was && is ? (
        <Block>{() => <View testID="change">{one(THING.before, drawn(before, wide, THING.before, was, true))}{one(THING.after, drawn(after, wide, THING.after, is), { marginTop: change.between, paddingTop: change.between, borderTopWidth: 1, borderColor: c.line })}</View>}</Block>
      ) : (
        <View testID="change" style={tall ? { flexDirection: 'row', gap: change.apart } : { gap: change.between }}>{one(THING.before, drawn(before, tall ? half : wide, THING.before))}{one(THING.after, drawn(after, tall ? half : wide, THING.after))}</View>
      )}
    </View>
  );
}

// the words that changed: struck through where they stood, marked where they stand
function Lines({ lines, old }: { lines: readonly Parts[]; old?: boolean }) {
  const { c } = useLook(), colour = old ? c.sub : c.ink;
  return lines.map(([start, other, end], i) => (
    <T key={i} as="body" style={{ color: colour, marginTop: i ? change.under : 0 }}>
      {start}{other ? <Text maxFontSizeMultiplier={page.grows} style={old ? { textDecorationLine: 'line-through' } : { backgroundColor: thin(c.accent, change.mark) }}>{other}</Text> : null}{end}
    </T>
  ));
}
