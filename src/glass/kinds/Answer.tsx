// An answer: two or three sentences of hers, and the numbers that matter as rows of bars. What went missing between two rows stands behind the
// shorter one, as a ghost in the thing's tint.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { Five, Row, ThingOf } from '../../contract/things.ts';
import { bars, page, sheet, talked, thing } from '../../look/measures.ts';
import { TALKED } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { thin } from '../light/paint.ts';
import { T, useLook } from '../look.tsx';
import { run } from '../move.ts';
import { Words } from '../Words.tsx';
import { Paragraphs } from './Plain.tsx';

export function Answer({ thing: x }: { thing: ThingOf<'answer'> }) {
  const { size, phone } = useGlass(), { text, rows, copies } = x.body, [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), talked.copiedMs); return () => clearTimeout(t); }, [copied]);
  return (
    <View>
      <Paragraphs as="inside" text={text} max={size.width - 2 * sheet.side} />
      {rows ? <Bars rows={rows} tint={x.tint} /> : null}
      {copies ? <View style={{ marginTop: thing.body }}><Words testID="answer-copy" as="quiet" text={copied ? TALKED.copied : `[${TALKED.copy}]`} max={size.words} left still onHandle={copied ? undefined : () => { phone.copy(`${x.title}\n${text}`); setCopied(true); }} /></View> : null}
    </View>
  );
}

export function Bars({ rows, tint }: { rows: readonly Row[]; tint: Five }) {
  const { size } = useGlass(), room = size.width - 2 * sheet.side - bars.label - bars.labelGap - bars.number, most = Math.max(1, ...rows.map((r) => r.n + (r.lost ?? 0))), px = (n: number) => (n / most) * Math.min(bars.most, room);
  return (
    <View style={{ marginTop: thing.body, gap: bars.apart }}>
      {rows.map((r, i) => (
        <View key={r.says} accessible accessibilityLabel={`${r.says}: ${r.n}`} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T as="caption" style={{ width: bars.label, marginRight: bars.labelGap }}>{r.says}</T>
          <Bar whole={px(r.n)} ghost={px(r.lost ?? 0)} tint={tint} after={i * bars.gapMs} />
          <T as="number" colour="ink" allowFontScaling={false} style={{ flex: 1, textAlign: 'right' }}>{r.n}</T>
        </View>
      ))}
    </View>
  );
}

// it draws itself from the left; what was lost follows where it ends
function Bar({ whole, ghost, tint, after }: { whole: number; ghost: number; tint: Five; after: number }) {
  const l = useLook(), { move } = l.t.motion, still = l.still, drawn = useSharedValue(0);
  useEffect(() => {
    drawn.value = withDelay(after, still ? withTiming(1, { duration: page.stillMs }) : move.type === 'timing' ? withTiming(1, { duration: bars.ms, easing: Easing.bezier(...move.bezier) }) : run(1, move, bars.most));
  }, [after, still, move, drawn]);
  const draws = useAnimatedStyle(() => (still ? { width: whole + ghost, opacity: drawn.value } : { width: (whole + ghost) * Math.min(1, drawn.value), opacity: 1 }));
  return (
    <Animated.View style={[{ height: bars.high, borderRadius: bars.high / 2, overflow: 'hidden' }, draws]}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: whole + ghost, borderRadius: bars.high / 2, backgroundColor: ghost ? thin(l.d.points[l.mode][tint - 1], bars.ghost) : undefined }} />
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: whole, borderRadius: bars.high / 2, backgroundColor: l.ground }}><View style={{ flex: 1, borderRadius: bars.high / 2, backgroundColor: thin(l.c.ink, bars.ink) }} /></View>
    </Animated.View>
  );
}
