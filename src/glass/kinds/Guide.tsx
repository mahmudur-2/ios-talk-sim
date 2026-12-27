// A guide: one picture, her light on the one spot of it, and the one thing to do. His next picture brings the next step. When it is done it is kept: what
// it is for, and the steps as small pictures; the one he touches lies above them again, large, with her light where it was.
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { ThingOf } from '../../contract/things.ts';
import { gives, page, sheet, shows, thing } from '../../look/measures.ts';
import { SEE } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Press, T, useLook } from '../look.tsx';
import { Picture } from '../Picture.tsx';
import { Fold } from '../places/Fold.tsx';
import { Sight } from '../Sight.tsx';
import { Words } from '../Words.tsx';
import { Turn } from './Turn.tsx';

type Of = { thing: ThingOf<'guide'> };
export function Guide({ thing: x }: Of) {
  const done = x.body.at >= x.body.steps.length;
  return <Turn by={done ? 'kept' : 'steps'}>{done ? <Kept thing={x} /> : <Steps thing={x} />}</Turn>;
}

function Steps({ thing: { id, body: { steps, at, waits } } }: Of) {
  const { her } = useHer(), { phone, size } = useGlass(), wide = size.width - 2 * sheet.side, step = steps[at], { shots } = phone;
  useEffect(() => {                                                        // she waits for his next picture: the newest screenshot goes to her by itself
    if (!waits || !shots) return;
    const before = shots.now(), was = before && before !== 'no' ? before.id : '';
    return shots.watch(() => { const now = shots.now(); if (now && now !== 'no' && now.id !== was) void her.show?.({ id: now.id, name: SEE.newest, looks: now.looks }, id); });
  }, [waits, shots, her, id]);
  return (
    <View style={{ paddingTop: thing.his }}>
      <Sight sight={step} label={step.says || SEE.newest} />
      {step.says ? (
        <>
          <View style={{ marginTop: shows.under }}><Turn by={step.says}><Says text={step.says} wide={wide} /></Turn></View>
          <T as="caption" testID="guide-step" style={{ marginTop: shows.step }}>{`${SEE.step[0]} ${at + 1} ${SEE.step[1]} ${steps.length}`}</T>
        </>
      ) : null}
      <Fold open={!!waits}><View style={{ paddingTop: shows.step }}><Words as="quiet" text={waits ?? ''} max={wide} left still /></View></Fold>
    </View>
  );
}

function Kept({ thing: { title, body: { steps } } }: Of) {
  const { shape } = useLook(), [seen, setSeen] = useState<number | null>(null), [wide, high] = gives.tile;
  return (
    <View style={{ paddingTop: thing.title }}>
      <T as="title">{title}</T>
      <Fold open={seen !== null}><View style={{ paddingTop: thing.body }}>{seen === null ? null : <Sight sight={steps[seen]} label={steps[seen].says} />}</View></Fold>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={false} style={{ marginTop: thing.body }} contentContainerStyle={{ gap: shows.gap }}>
        {steps.map((s, i) => (
          <Press key={s.picture} testID={`guide-kept-${i}`} label={s.says} onPress={() => setSeen(seen === i ? null : i)} style={{ width: shows.column }}>
            <Picture name={s.picture} width={wide} height={high} corners={Math.min(shape.block, gives.corners)} />
            <View style={{ marginTop: shows.caption }}><Words as="caption" colour={seen === i ? 'ink' : undefined} text={s.says} max={shows.column} left still /></View>
          </Press>
        ))}
      </ScrollView>
    </View>
  );
}

// her sentence; what he has to type letter by letter (an address, a long number) stands in the look's numbers
const TYPED = /(\d[\d.:-]{4,}\d)/;
function Says({ text, wide }: { text: string; wide: number }) {
  const l = useLook(), { fontFamily, fontWeight } = l.text('number'), parts = text.split(TYPED);
  if (parts.length < 2) return <Words testID="guide-says" as="inside" text={text} max={wide} left still />;
  return <T as="inside" testID="guide-says" accessibilityLabel={text}>{parts.map((p, i) => (i % 2 ? <Text key={i} maxFontSizeMultiplier={page.grows} style={{ fontFamily, fontWeight, fontStyle: 'normal' }}>{p}</Text> : p))}</T>;
}
