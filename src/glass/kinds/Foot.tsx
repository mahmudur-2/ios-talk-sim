// His yes: one question, and one answer whose weight grows with what leaves his house. Then her answers. When it is done, what became of it stands in
// their place, and stays; after a slide that is a moment later, so that he sees his yes taken. Under it she may ask her one question.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { Answer, Thing } from '../../contract/things.ts';
import { holds, press, sheet, slide, thing } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Button, Press, T, useLook } from '../look.tsx';
import { Fold } from '../places/Fold.tsx';
import { Result } from '../Result.tsx';
import { Slide } from '../Slide.tsx';
import { Words } from '../Words.tsx';
import { Sign } from './Deeper.tsx';
import { Turn } from './Turn.tsx';

export const feet = (x: Thing) => !!(x.asks || x.result || x.answers?.length || x.kind === 'deeper');
export function Foot({ thing: now }: { thing: Thing }) {
  const { her } = useHer(), { open, lay, phone } = useGlass(), [slid, setSlid] = useState<Thing | null>(null), [seen, setSeen] = useState(false), [back, setBack] = useState(false);
  // what he answered stands as it was until its check was seen and she has said what became of it
  const x = slid && !(seen && (now.stands !== slid.stands || now.result?.says !== slid.result?.says)) ? slid : now, { result, asks } = x, act = (does: string) => her.act({ on: x.id, does });
  useEffect(() => { if (!slid) return; const t = setTimeout(() => setSeen(true), slide.holdMs); return () => clearTimeout(t); }, [slid]);
  useEffect(() => { if (slid && x !== slid) { setSlid(null); setSeen(false); setBack(false); } }, [slid, x]);
  const taken = async (does: 'yes' | 'undo') => { setSlid(x); if (does === 'yes' && asks?.by === 'glance' && !(await phone.glance?.())) setSlid(null); else act(does); };
  const answer = (a: Answer) => { if (a.opens) open(a.opens); else { act(a.id); if (a.id === 'later') lay(null); } };
  const text = x.kind === 'draft' ? x.body : x.kind === 'letter' ? x.body.draft : undefined, gives = asks?.by === 'sheet' && phone.hand && text ? async () => { if (await phone.hand!(text.text, text.to)) act('yes'); } : null;
  // a pill stands alone: not to touch it is "later". Where Apple's own sheet gives it away, the button before "Later" is that one
  const answers = (x.answers ?? []).slice(0, 2).filter((a) => (a.id === 'later' ? asks?.by !== 'yes' : !gives)), undo = result?.undo === 'touch' ? () => act('undo') : result?.undo === 'slide' ? () => setBack(!back) : undefined;
  return (
    <View>
      {x.kind === 'deeper' ? <Sign thing={x} /> : null}
      <Turn by={result ? result.says : asks ? asks.words : 'answers'}>
        {result ? (
          <View>
            {x.stands === 'failed' ? <Failed says={result.says} /> : <Result says={result.says} testID="thing-result" onUndo={undo} />}
            {result.undo === 'slide' ? <Fold open={back}><View style={{ paddingTop: thing.wonders }}><Slide testID="undo-slide" words={THING.takeBack} done={!!slid} onEnd={() => { void taken('undo'); }} /></View></Fold> : null}
            <Wonders thing={x} answer={answer} />
          </View>
        ) : (
          <View style={{ gap: press.gap }}>
            {asks?.by === 'yes' ? <Pill thing={x} asks={asks} yes={() => { phone.tick('yes'); act('yes'); }} /> : null}
            {asks?.by === 'slide' || (asks?.by === 'glance' && phone.glance) ? <Slide testID="thing-slide" words={asks.words} done={!!slid} onEnd={() => { void taken('yes'); }} /> : null}
            {gives || answers.length ? (
              <View style={{ flexDirection: 'row', gap: press.gap }}>
                {gives ? <Button wide testID="thing-hand" words={asks!.words} onPress={() => { void gives(); }} /> : null}
                {answers.map((a, i) => <View key={a.id} style={{ flexDirection: 'row', flex: a.words.length > thing.long[0] ? thing.long[1] : 1 }}><Button wide second={i > 0 || a.id === 'later'} testID={`thing-${a.id}`} words={a.words} onPress={() => answer(a)} /></View>)}
              </View>
            ) : null}
          </View>
        )}
      </Turn>
    </View>
  );
}

// nothing of his leaves the house: her question, and at its right the small yes
function Pill({ thing: x, asks, yes }: { thing: Thing; asks: NonNullable<Thing['asks']>; yes: () => void }) {
  const { c } = useLook(), { size } = useGlass(), [wide, setWide] = useState(slide.pill * 2);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: press.gap }}>
      <View style={{ flex: 1 }}><Words as="inside" text={asks.says ?? x.line} max={size.width - 2 * sheet.side - press.gap - wide} left still /></View>
      <View onLayout={(e) => setWide(e.nativeEvent.layout.width)}>
        <Press label={asks.words} testID="thing-yes" small onPress={yes} style={{ height: slide.pill, paddingHorizontal: slide.pill / 2, borderRadius: slide.pill / 2, backgroundColor: c.signal, justifyContent: 'center' }}><T as="pill">{asks.words}</T></Press>
      </View>
    </View>
  );
}

// after his third yes: may she do that kind alone? What she says to his answer stands in the same place
function Wonders({ thing: x, answer }: { thing: Thing; answer: (a: Answer) => void }) {
  const { size } = useGlass(), { wonders, answers = [] } = x;
  return (
    <Fold arrives open={!!wonders}>
      <Turn by={wonders ?? ''}>
        <View style={{ paddingTop: thing.wonders }}>
          {wonders ? <Words testID="thing-wonders" as="inside" text={wonders} max={size.width - 2 * sheet.side} left still /> : null}
          {answers.length ? <View style={{ flexDirection: 'row', gap: press.gap, marginTop: thing.answers }}>{answers.slice(0, 2).map((a, i) => <Button key={a.id} wide second={i > 0} testID={`thing-${a.id}`} words={a.words} onPress={() => answer(a)} />)}</View> : null}
        </View>
      </Turn>
    </Fold>
  );
}

function Failed({ says }: { says: string }) {
  const { c } = useLook(), { size } = useGlass(), [wide, high] = holds.bar;
  return <View style={{ flexDirection: 'row', gap: thing.checkGap }}><View style={{ height: 21, justifyContent: 'center' }}><View style={{ width: wide, height: high, borderRadius: high / 2, backgroundColor: c.bad }} /></View><Words testID="thing-result" as="quiet" text={says} max={size.width - 2 * sheet.side - wide - thing.checkGap} left still /></View>;
}
