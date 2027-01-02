// Think: what he said, asked and tried here, newest first, and under it her guesses and his. A place of its own for a full head: she listens
// and does not answer between his sentences. As long as her side cannot do that (`think`), a hard question begins a talk like any other, and under it stands
// what is really there: what she is on, what she reminds him of, and what she found out.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import type { Guess, Thing } from '../../contract/things.ts';
import { list, page, press, think } from '../../look/measures.ts';
import { FIRST_LINES, THOUGHTS, WORK } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Bullet } from '../home/Bullet.tsx';
import { Button, Press, T, useLook } from '../look.tsx';
import { Result } from '../Result.tsx';
import { Words } from '../Words.tsx';
import { Block } from './Block.tsx';
import { Fold } from './Fold.tsx';
import { List } from './List.tsx';
import { Page } from './Page.tsx';
import { Filled, Job, Row } from './Row.tsx';
import { hourOf, thoughtOf } from './work.ts';

export const Think = () => (useHer().now.can.includes('think') ? <Whole /> : <Today />);

// the hour that a reminder has goes on while he reads: it is drawn anew when the next one is over, and each minute, so that tomorrow becomes today
const MINUTE = 60_000;
function Today() {
  const { talk } = useGlass(), { now } = useHer(), [at, tick] = useState(Date.now), { on, ahead, found } = thoughtOf(now.holds.things, now.reminds, at), next = ahead.length ? Math.min(at + MINUTE, ...ahead.map((r) => r.at)) : 0;
  const none = WORK.none[!now.can.includes('holds') ? 'ahead' : now.can.includes('reminders') ? 'both' : 'found'], parts = [on, ahead, found].map((x) => x.length > 0);
  useEffect(() => { if (!next) return; const t = setTimeout(() => tick(Date.now()), Math.max(0, next - Date.now())); return () => clearTimeout(t); }, [at, next]);
  return (
    <Page id="think" first={WORK.hard} onFirst={() => talk()}>
      <Filled id="think" some={parts.includes(true)} none={none}>
        {parts[0] ? <List first label={WORK.now}>{on.map((x) => <Job key={x.id} thing={x} />)}</List> : null}
        {parts[1] ? <List first={!parts[0]} label={WORK.ahead}>{ahead.map((r) => <Row key={r.id} testID={`ahead-${r.id}`} says={r.body}><T as="quiet">{r.loud ? `${hourOf(r.at, at)}, ${WORK.alarm}` : hourOf(r.at, at)}</T></Row>)}</List> : null}
        {parts[2] ? <List first={!parts[0] && !parts[1]} label={WORK.found}>{found.map((x) => <Job key={x.id} thing={x} />)}</List> : null}
      </Filled>
    </Page>
  );
}

function Whole() {
  const { talk } = useGlass(), { now } = useHer(), [first, second] = FIRST_LINES.think, shelf = now.holds.things.filter((x) => x.lives === 'think' && x.shelf), { guesses = [] } = now.holds;
  return (
    <Page id="think" first={first} second={second} onFirst={() => talk('long')} onSecond={(n) => talk(n ? 'test' : 'explain')}>
      {shelf.length || guesses.length ? <>{shelf.length ? <Shelf things={shelf} /> : null}{guesses.length ? <Guesses guesses={guesses} first={!shelf.length} /> : null}</> : null}
    </Page>
  );
}

// what she calls old lies folded away under one quiet word
function Shelf({ things }: { things: readonly Thing[] }) {
  const { size } = useGlass(), [open, setOpen] = useState(false), old = things.filter((x) => x.older);
  return (
    <>
      <Lie things={things.filter((x) => !x.older)} />
      {old.length ? <><View style={{ paddingVertical: page.quiet }}><Words testID="shelf-older" as="quiet" text={THOUGHTS.older} max={size.words} left still onHandle={() => setOpen(!open)} /></View><Fold open={open}><Lie things={old} /></Fold></> : null}
    </>
  );
}
function Lie({ things }: { things: readonly Thing[] }) {
  const { c } = useLook(), { open, size } = useGlass(), inset = think.point + think.pointGap;
  return things.map((x, i) => (
    <View key={x.id} style={i ? { borderTopWidth: 1, borderColor: c.line } : null}>
      <Press label={`${x.called ?? x.title}. ${x.shelf}`} testID={`shelf-${x.id}`} onPress={() => open(x.id)} style={{ paddingTop: i ? list.shelf : 0, paddingBottom: list.shelf, flexDirection: 'row' }}>
        <View style={{ width: inset, height: 27, justifyContent: 'center' }}>{x.project ? <Bullet tint={x.tint} size={think.point} /> : <View style={{ width: think.point, height: think.point, borderRadius: think.point / 2, backgroundColor: c.sub }} />}</View>
        <View>
          <Words as="older" text={x.called ?? x.title} max={size.words - inset} left still />
          <T as="quiet" style={{ marginTop: think.says }}>{x.shelf}</T>
        </View>
      </Press>
    </View>
  ));
}

// a guess that he saw open stays where it stood until he leaves; at his next visit it lies among the settled ones
function Guesses({ guesses, first }: { guesses: readonly Guess[]; first: boolean }) {
  const { c } = useLook(), { talk, size } = useGlass(), stood = useRef(new Set<string>()), [old, setOld] = useState(false);
  for (const g of guesses) if (g.stands === 'open') stood.current.add(g.id);
  const here = guesses.filter((g) => stood.current.has(g.id)), hers = here.filter((g) => g.whose === 'hers'), his = here.filter((g) => g.whose === 'his'), settled = guesses.filter((g) => !stood.current.has(g.id));
  return (
    <View style={{ marginTop: first ? 0 : page.below - list.shelf }}>
      <T as="label" accessibilityRole="header" style={{ marginBottom: list.pad }}>{THOUGHTS.label}</T>
      {hers.map((g, i) => (i ? <View key={g.id} style={{ marginTop: think.block }}><Hers guess={g} max={size.words} /></View> : <Block key={g.id}>{(inset) => <Hers guess={g} max={size.words - inset} first />}</Block>))}
      {his.map((g, i) => (
        <View key={g.id} style={{ marginTop: i || hers.length ? think.block : 0 }}>
          <T as="body">{`“${g.says}”`}</T>
          <T as="caption" style={{ marginTop: think.says }}>{g.caption}</T>
        </View>
      ))}
      <View style={{ marginTop: here.length ? think.handle : 0 }}><Words testID="guess-own" as="quiet" text={THOUGHTS.own} max={size.words} left still onHandle={() => talk('guess')} /></View>
      {settled.length ? (
        <View style={{ marginTop: think.handle }}>
          <Words testID="guess-settled" as="quiet" text={THOUGHTS.settled} max={size.words} left still onHandle={() => setOld(!old)} />
          <Fold open={old}>
            <View style={{ paddingTop: think.settled }}>
              {settled.map((g, i) => (
                <View key={g.id} style={[{ paddingVertical: list.pad }, i ? { borderTopWidth: 1, borderColor: c.line } : null]}>
                  <Words as="more" text={g.whose === 'his' ? `“${g.says}”` : g.says} max={size.words} left still />
                  <View style={{ marginTop: think.says }}><Settled guess={{ ...g, caption: g.caption.charAt(0).toLowerCase() + g.caption.slice(1) }} /></View>
                </View>
              ))}
            </View>
          </Fold>
        </View>
      ) : null}
    </View>
  );
}
const Settled = ({ guess: g }: { guess: Guess }) => (g.stands === 'held' ? <Result says={g.caption} /> : <T as="quiet">{g.caption}</T>);

function Hers({ guess: g, max, first }: { guess: Guess; max: number; first?: boolean }) {
  const { her } = useHer(), [said, setSaid] = useState(false), open = g.stands === 'open' && !said, answer = (does: 'held' | 'wrong') => { setSaid(true); her.act({ on: g.id, does }); };
  return (
    <View testID={`guess-${g.id}`}>
      <Words as={first ? 'inside' : 'older'} text={g.says} max={max} left still />
      {g.why ? <View style={{ marginTop: think.why }}><Words as="quiet" text={g.why} max={max} left still /></View> : null}
      <View style={{ marginTop: think.caption }}>{g.stands === 'open' ? <T as="caption">{g.caption}</T> : <Settled guess={g} />}</View>
      <Fold open={open}>
        <View style={{ flexDirection: 'row', gap: first ? think.pair : page.gap, paddingTop: think.answers }}>
          {([['held', THOUGHTS.right], ['wrong', THOUGHTS.wrong]] as const).map(([does, words]) => (first
            ? <View key={does} style={{ flex: 1 }}><Button testID={`guess-${does}`} second high={think.high} words={words} onPress={() => answer(does)} /></View>
            : <Press key={does} testID={`guess-${g.id}-${does}`} label={words} small onPress={() => answer(does)} style={{ marginRight: press.gap }}><T as="small">{words}</T></Press>))}
        </View>
      </Fold>
    </View>
  );
}
