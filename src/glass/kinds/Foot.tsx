// His yes: one question, and one answer whose weight grows with what leaves his house. Then her answers. When it is done, what became of it stands in
// their place, and stays; after a slide that is a moment later, so that he sees his yes taken. Under it she may ask her one question.
// Where his touch has to go home first (Thing.touch), it is seen at once all the same: the slide stays taken, and what he touched else stands dim until she has answered. Did it do nothing, she says why,
// and what he touched is there again. What she warns of stands over the slide, always. A thing that waits for his yes and has no answer of hers beside it can be let go here too, and for five seconds had back.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Answer, Thing } from '../../contract/things.ts';
import { line, page, press, sheet, slide, thing } from '../../look/measures.ts';
import { HOLDS, THING } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Button, Press, T, useLook } from '../look.tsx';
import { Fold } from '../places/Fold.tsx';
import { useGone } from '../places/gone.ts';
import { Result } from '../Result.tsx';
import { Slide } from '../Slide.tsx';
import { Words } from '../Words.tsx';
import { Sign } from './Deeper.tsx';
import { Turn } from './Turn.tsx';

export const feet = (x: Thing) => !!(x.asks || x.result || x.answers?.length || x.kind === 'deeper');
export function Foot({ thing: now }: { thing: Thing }) {
  const { her } = useHer(), { open, lay, phone, size } = useGlass(), wide = size.width - 2 * sheet.side, gone = useGone(() => her.act({ on: now.id, does: 'gone' })), went = useRef(false), [slid, setSlid] = useState<Thing | null>(null), [seen, setSeen] = useState(false), [back, setBack] = useState(false);
  if (now.touch === 'sent') went.current = true;                           // his touch goes home: from then on her answer ends it, also one that changes nothing
  // what he answered stands as it was until its check was seen and she has said what became of it
  const x = slid && !(seen && ((went.current && now.touch !== 'sent') || now.stands !== slid.stands || now.result?.says !== slid.result?.says)) ? slid : now, { asks } = x, act = (does: string) => her.act({ on: x.id, does });
  const result = asks ? undefined : x.result, why = x.touch === 'away' ? THING.away : asks ? x.result?.says : undefined, waits = x.touch === 'sent';
  useEffect(() => { if (gone.is === 'leaves') lay(null); }, [gone.is, lay]);
  useEffect(() => { if (!slid) return; const t = setTimeout(() => setSeen(true), slide.holdMs); return () => clearTimeout(t); }, [slid]);
  useEffect(() => { if (slid && x !== slid) { setSlid(null); setSeen(false); setBack(false); went.current = false; } }, [slid, x]);
  const taken = async (does: 'yes' | 'undo') => { setSlid(x); if (does === 'yes' && asks?.by === 'glance' && !(await phone.glance?.())) setSlid(null); else act(does); };
  const answer = (a: Answer) => { if (a.opens) open(a.opens); else { act(a.id); if (a.id === 'later') lay(null); } };
  const text = x.kind === 'draft' ? x.body : x.kind === 'letter' ? x.body.draft : undefined, gives = asks?.by === 'sheet' && phone.hand && text ? async () => { if (await phone.hand!(text.text, text.to)) act('yes'); } : null;
  // a pill stands alone: not to touch it is "later". Where Apple's own sheet gives it away, the button before "Later" is that one
  const answers = (x.answers ?? []).slice(0, 2).filter((a) => (a.id === 'later' ? asks?.by !== 'yes' : !gives)), undo = result?.undo === 'touch' ? () => act('undo') : result?.undo === 'slide' ? () => setBack(!back) : undefined;
  return (
    <View>
      {x.kind === 'deeper' ? <Sign thing={x} /> : null}
      <Turn by={gone.is !== 'here' ? 'gone' : result ? result.says : asks ? `${asks.words} ${why ?? ''}` : 'answers'}>
        {gone.is !== 'here' ? (
          <View style={{ height: slide.height, justifyContent: 'center' }}><Words testID="thing-gone" as="quiet" text={HOLDS.gone} max={wide} still onHandle={gone.undo} /></View>
        ) : result ? (
          <Dim on={waits}>
            {why ? <View style={{ marginBottom: press.gap }}><Result bad says={why} testID="thing-why" /></View> : null}
            <Result bad={x.stands === 'failed' || x.touch === 'not'} says={result.says} testID="thing-result" onUndo={undo} />
            {result.undo === 'slide' ? <Fold open={back}><View style={{ paddingTop: thing.wonders }}><Slide testID="undo-slide" words={THING.takeBack} done={!!slid} onEnd={() => { void taken('undo'); }} /></View></Fold> : null}
            <Wonders thing={x} answer={answer} />
          </Dim>
        ) : (
          <View style={{ gap: press.gap }}>
            {why ? <Result bad says={why} testID="thing-why" /> : null}
            {asks?.says && asks.by !== 'yes' ? <Words testID="thing-asks" as="quiet" colour="ink" text={asks.says} max={wide} left still /> : null}
            {asks?.by === 'yes' ? <Pill thing={x} asks={asks} yes={() => { phone.tick('yes'); act('yes'); }} /> : null}
            {asks?.by === 'slide' || (asks?.by === 'glance' && phone.glance) ? <Slide testID="thing-slide" words={asks.words} done={!!slid} onEnd={() => { void taken('yes'); }} /> : null}
            {gives || answers.length ? (
              <View style={{ flexDirection: 'row', gap: press.gap }}>
                {gives ? <Button wide testID="thing-hand" words={asks!.words} onPress={() => { void gives(); }} /> : null}
                {answers.map((a, i) => <View key={a.id} style={{ flexDirection: 'row', flex: a.words.length > thing.long[0] ? thing.long[1] : 1 }}><Button wide second={i > 0 || a.id === 'later'} testID={`thing-${a.id}`} words={a.words} onPress={() => answer(a)} /></View>)}
              </View>
            ) : null}
            {asks && !x.answers?.length && !slid ? <View style={{ alignItems: 'center', paddingTop: thing.line }}><Words testID="thing-let" as="quiet" text={THING.letGo} max={wide} still onHandle={gone.let} /></View> : null}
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

// under what became of it: her one question (after his third yes: may she do that kind alone?), or only an answer of hers (taken back, it can go in again). What she says to his answer stands in the same place
function Wonders({ thing: x, answer }: { thing: Thing; answer: (a: Answer) => void }) {
  const { size } = useGlass(), { wonders, answers = [] } = x;
  return (
    <Fold arrives open={!!wonders || answers.length > 0}>
      <Turn by={wonders ?? answers.map((a) => a.id).join(' ')}>
        <View style={{ paddingTop: thing.wonders }}>
          {wonders ? <Words testID="thing-wonders" as="inside" text={wonders} max={size.width - 2 * sheet.side} left still /> : null}
          {answers.length ? <View style={{ flexDirection: 'row', gap: press.gap, marginTop: wonders ? thing.answers : 0 }}>{answers.slice(0, 2).map((a, i) => <Button key={a.id} wide second={i > 0 || !wonders} testID={`thing-${a.id}`} words={a.words} onPress={() => answer(a)} />)}</View> : null}
        </View>
      </Turn>
    </Fold>
  );
}

// what he has touched, and she has not answered yet
export function Dim({ on, children }: { on: boolean; children: ReactNode }) {
  return <Animated.View pointerEvents={on ? 'none' : 'auto'} style={{ opacity: on ? line.dims : 1, transitionProperty: 'opacity', transitionDuration: page.quickMs }}>{children}</Animated.View>;
}
