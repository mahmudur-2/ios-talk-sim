// A thing, open: whose it is and his own words, the title, the body of its kind, the proof, and at its foot what it asks of him (Foot.tsx). Once for
// every kind; a kind draws only its body. When the id changes while the sheet is up, the sheet stands and holds the other thing.
import type { ComponentType } from 'react';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { Thing } from '../../contract/things.ts';
import { page, sheet, thing } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Taught } from '../places/Taught.tsx';
import { Sheet } from '../Sheet.tsx';
import { Words } from '../Words.tsx';
import { Spread } from './Deeper.tsx';
import { feet, Foot } from './Foot.tsx';
import { Head, Large } from './Head.tsx';
import type { From } from './Head.tsx';
import { KINDS, OWN } from './index.ts';
import { Itself } from './Itself.tsx';
import type { From as Place } from './Itself.tsx';
import { Plain } from './Plain.tsx';
import { Proof } from './Proof.tsx';
import { Steps } from './Steps.tsx';
import { Turn } from './Turn.tsx';

export function Open({ id }: { id: string }) {
  const up = useRef({ id, stands: false });
  if (up.current.id !== id) up.current = { id, stands: true };
  return <One key={id} id={id} stands={up.current.stands} />;
}

function One({ id, stands }: { id: string; stands: boolean }) {
  const { her, now } = useHer(), { lay } = useGlass(), found = now.holds.things.find((x) => x.id === id), last = useRef(found), gone = !found && !!last.current, stand = found?.stands;
  if (found) last.current = found;
  useEffect(() => { if (gone) lay(null); }, [gone, lay]);                  // she holds it no more: the sheet falls, and shows it until it has
  useEffect(() => { if (stand) her.act({ on: id, does: 'seen' }); }, [her, id, stand]);      // he has it before him, and each turn that it takes meanwhile: it is no news any more
  const x = last.current;
  return x ? <Whole thing={x} stands={stands} /> : <Taught id={id} stands={stands} />;       // not a thing: something she can do, can reach, or cannot do yet
}

function Whole({ thing: x, stands }: { thing: Thing; stands: boolean }) {
  const { size } = useGlass(), dot = usePoint(x, stands), [proof, setProof] = useState(false), [large, setLarge] = useState<From | null>(null), [itself, setItself] = useState<{ from: Place | null } | null>(null);
  const [calm, setCalm] = useState(false);
  useEffect(() => { const t = setTimeout(() => setCalm(true), page.longMs / 5); return () => clearTimeout(t); }, []);      // from then on, what grows deeper is what he has just opened
  const Body = (KINDS[x.kind] ?? Plain) as ComponentType<{ thing: Thing; opens?: (from: Place) => void }>, file = x.open?.what === 'page' ? x.open.file : null, works = !!x.steps?.length && x.stands === 'now' && x.kind === 'plain', own = OWN.has(x.kind), from = x.kind === 'pick' ? page.shift : 0;
  const lines = (
    <View>
      <Head thing={x} dot={dot} own={own} grows={setLarge} hides={!!large} />
      {own ? <View style={{ height: thing.title }} /> : <Turn by={x.title} from={from}><View style={{ paddingTop: thing.title, paddingBottom: thing.body }}><Words testID="title" as="title" text={x.title} max={size.width - 2 * sheet.side} left still /></View></Turn>}
      <Turn by={works ? 'works' : x.kind === 'pick' ? x.title : x.kind} from={-from}>{works ? <Steps all={x.steps!} /> : <Body thing={x} opens={(from) => setItself({ from })} />}</Turn>
      {file && x.kind !== 'made' ? <View style={{ marginTop: thing.body }}><Words testID="open-page" as="quiet" text={THING.opens} max={size.width - 2 * sheet.side} left still onHandle={() => setItself({ from: null })} /></View> : null}
      {x.proof ? <Proof thing={{ ...x, proof: x.proof }} shown={proof} touch={() => setProof(!proof)} /> : null}
    </View>
  );
  return (
    <>
      <Sheet testID="open" stands={stands} under={!!itself} follow={proof || (calm && x.kind === 'deeper')} foot={feet(x) ? <Foot thing={x} /> : undefined}>{x.kind === 'deeper' ? <Spread thing={x}>{lines}</Spread> : lines}</Sheet>
      {large ? <Large from={large} gone={() => setLarge(null)} /> : null}
      {itself && file ? <Itself thing={x} file={file} from={itself.from} gone={() => setItself(null)} /> : null}
    </>
  );
}

// its point: out of her light onto the label, where it is the dot; and home again when he closes the sheet and the thing is still open
const LIT: readonly Thing['stands'][] = ['now', 'waiting', 'ready', 'yes'], LABEL = [sheet.side + thing.dot / 2, sheet.from + sheet.pad + 2 * thing.dot] as const;
function usePoint(x: Thing, stands: boolean) {
  const { fly, over } = useGlass(), lit = !!x.string && LIT.includes(x.stands), [there, setThere] = useState(!lit || stands), flies = useRef(!there), was = useRef({ x, lit, fly }), closes = over === null;
  was.current = { x, lit, fly };
  useEffect(() => { const { x: it, fly: go } = was.current; if (flies.current) void go(it.string!, LABEL, it.tint, { of: it.id }).then(() => setThere(true)); }, []);
  useEffect(() => { const { x: it, lit: still, fly: go } = was.current; if (!closes || !still) return; setThere(false); void go(LABEL, it.string!, it.tint, { of: it.id }); }, [closes]);
  return there;
}
