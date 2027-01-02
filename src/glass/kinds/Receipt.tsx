// What she did for a thing: four short blocks, who did it, and the way back where there is one. The full record of her steps stands behind one quiet
// handle and nowhere else.
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { View } from 'react-native';
import type { Receipt as Done, Thing } from '../../contract/things.ts';
import { press, receipt, sheet, slide, thing } from '../../look/measures.ts';
import { closedTo } from '../../look/places.ts';
import { RECEIPT, THING } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Button, T } from '../look.tsx';
import { Check, Result } from '../Result.tsx';
import { Sheet } from '../Sheet.tsx';
import { Slide } from '../Slide.tsx';
import { Words } from '../Words.tsx';
import { Turn } from './Turn.tsx';

export function Receipt({ id }: { id: string }) {
  const { now } = useHer(), { lay } = useGlass(), found = now.holds.things.find((t) => t.id === id), last = useRef(found), [all, setAll] = useState(false);
  if (found) last.current = found;
  const x = last.current, r = x?.receipt;
  useEffect(() => { if (!r) lay(null); }, [r, lay]);
  if (!x || !r) return null;
  return (
    <Sheet testID="receipt" stands turn={all ? 'steps' : 'blocks'} foot={r.back || r.keep || r.steps.length || x.result ? <Foot thing={x} r={r} all={all} show={() => setAll(!all)} /> : undefined}>
      <Title text={x.title} />
      <Turn by={all ? 'steps' : 'blocks'}>{all ? <Record steps={r.steps} /> : <Blocks thing={x} r={r} />}</Turn>
    </Sheet>
  );
}
const Title = ({ text }: { text: string }) => <Words testID="receipt-title" as="inside" text={text} max={useGlass().size.width - 2 * sheet.side} left still />;

function Blocks({ thing: x, r }: { thing: Thing; r: Done }) {
  const { go, open, size } = useGlass(), { can } = useHer().now, wide = size.width - 2 * sheet.side, inset = thing.check + thing.checkGap;
  const line = (says: string, i: number) => <View key={i} style={{ marginTop: receipt.line }}><Words as="quiet" colour="ink" text={says} max={wide} left still /></View>;
  const block = (label: string, lines: ReactNode) => <View style={{ marginTop: receipt.block }}><T as="label" accessibilityRole="header">{label}</T>{lines}</View>;
  const there = () => { if (x.lives && !closedTo(can).includes(x.lives)) go(x.lives); open(x.id); };
  return (
    <View>
      {block(RECEIPT.did, r.did.slice(0, 3).map(line))}
      {block(RECEIPT.touched, r.touched.slice(0, 3).map(line))}
      {block(RECEIPT.lies, <View style={{ marginTop: receipt.line }}><Words testID="receipt-lies" as="quiet" text={`[${r.lies.replace(/[[\]]/g, '')}]`} max={wide} left still onHandle={there} /></View>)}
      {block(RECEIPT.proof, r.proof.slice(0, 3).map((says, i) => <View key={i} style={{ flexDirection: 'row', gap: thing.checkGap, marginTop: receipt.line }}><Check /><Words as="quiet" colour="ink" text={says} max={wide - inset} left still /></View>))}
      <View style={{ marginTop: receipt.who }}><Words as="caption" text={r.who} max={wide} left still /></View>
    </View>
  );
}

const Record = ({ steps }: { steps: Done['steps'] }) => (
  <View style={{ marginTop: receipt.block, gap: receipt.step }}>
    {steps.map(([when, what], i) => <View key={i} style={{ flexDirection: 'row' }}><T as="number" style={{ width: receipt.when, lineHeight: 21 }}>{when}</T><T as="quiet" colour="ink" style={{ flex: 1 }}>{what}</T></View>)}
  </View>
);

// taking it back is a touch, or the slide where that changes something outside his house. Then what became of it stands here, or, where the thing asks
// for his yes again, the thing itself
function Foot({ thing: x, r, all, show }: { thing: Thing; r: Done; all: boolean; show: () => void }) {
  const { her } = useHer(), { fly, lay, open } = useGlass(), keep = useRef<ComponentRef<typeof View>>(null), [slid, setSlid] = useState(false), [seen, setSeen] = useState(false), act = (does: string) => her.act({ on: x.id, does });
  useEffect(() => { if (!slid) return; const t = setTimeout(() => setSeen(true), slide.holdMs); return () => clearTimeout(t); }, [slid]);
  useEffect(() => { if (seen && !r.back && !x.result) open(x.id); }, [seen, r.back, x.result, x.id, open]);
  const back = slid && !seen ? 'slide' : r.back, says = !back && x.result ? x.result.says : null;
  const keeps = () => { act('keep'); void fly(keep, 'teach', x.tint); lay(null); };
  return (
    <View>
      <Turn by={says ?? back ?? ''}>
        <View style={{ gap: press.gap }}>
          {says ? <Result testID="receipt-result" says={says} /> : null}
          {back === 'slide' ? <Slide testID="receipt-slide" words={THING.takeBack} done={slid} onEnd={() => { setSlid(true); act('back'); }} /> : null}
          {back === 'touch' || r.keep ? (
            <View style={{ flexDirection: 'row', gap: press.gap }}>
              {back === 'touch' ? <Button wide testID="receipt-back" words={RECEIPT.back} onPress={() => { setSlid(true); setSeen(true); act('back'); }} /> : null}
              {r.keep ? <View ref={keep} collapsable={false} style={{ flex: 1, flexDirection: 'row' }}><Button wide second testID="receipt-keep" words={RECEIPT.keep} onPress={keeps} /></View> : null}
            </View>
          ) : null}
        </View>
      </Turn>
      {r.steps.length ? <View style={{ marginTop: receipt.handle }}><Words key={String(all)} testID="receipt-steps" as="quiet" text={all ? RECEIPT.first : RECEIPT.steps} max={300} left still onHandle={show} /></View> : null}
    </View>
  );
}
