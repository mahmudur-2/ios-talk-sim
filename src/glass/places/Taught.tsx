// The sheet of something she can do, can reach, or cannot do yet, and the short list he can pick from.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Ability, At, Limit, Reach, Teach } from '../../contract/things.ts';
import { line, list, page, press, sheet, taught } from '../../look/measures.ts';
import { TAUGHT } from '../../look/words.ts';
import { useGlass, useHer } from '../here.ts';
import { Button, T, useLook } from '../look.tsx';
import { appear } from '../move.ts';
import { Picture } from '../Picture.tsx';
import { Sheet } from '../Sheet.tsx';
import { Words } from '../Words.tsx';
import { Fold } from './Fold.tsx';
import { useGone } from './gone.ts';
import { Sentence } from './Sentence.tsx';
import { twoOf } from './sentence.ts';
import { useTravel } from './travel.ts';

type What = { is: 'can'; x: Ability } | { is: 'reach'; x: Reach } | { is: 'end'; x: Limit } | { is: 'short'; x: readonly Limit[] };
const whatOf = (t: Teach | undefined, id: string): What | null => {
  if (!t) return null;
  if (id === 'short') return t.short ? { is: 'short', x: t.short } : null;
  const can = t.can.find((x) => x.id === id), reach = t.reach.find((x) => x.id === id), end = [...t.ends, ...t.short ?? []].find((x) => x.id === id);
  return can ? { is: 'can', x: can } : reach ? { is: 'reach', x: reach } : end ? { is: 'end', x: end } : null;
};

export function Taught({ id, stands }: { id: string; stands: boolean }) {
  const { her, now } = useHer(), { lay, open, size } = useGlass(), found = whatOf(now.holds.teach, id), last = useRef(found), [shows, setShows] = useState(false), wide = size.width - 2 * sheet.side;
  if (found) last.current = found;
  const what = last.current, gone = useGone(() => her.act({ on: id, does: 'gone' })), fresh = what?.is === 'can' && what.x.fresh, waits = gone.is !== 'here';
  useEffect(() => { if (gone.is === 'leaves' || !found) lay(null); }, [gone.is, found, lay]);                      // she has it no more: the sheet falls, and shows it until it has
  useEffect(() => { if (fresh) her.act({ on: id, does: 'seen' }); }, [fresh, her, id]);
  if (!what) return null;
  const ends = what.is === 'end' ? what.x : null, answer = ends?.answer, undo = <Words testID="taught-undo" as="quiet" text={TAUGHT.gone} max={wide} still onHandle={gone.undo} />;
  const pair = (...all: ReactNode[]) => <View style={{ flexDirection: 'row', gap: press.gap, minHeight: press.wide, alignItems: 'center', justifyContent: 'center' }}>{waits ? undo : all}</View>;
  const foot = what.is === 'can' ? pair(<Button key="try" wide testID="taught-try" words={TAUGHT.tries} onPress={() => { her.act({ on: id, does: 'try' }); lay(null); }} />, <Button key="go" wide second testID="taught-go" words={TAUGHT.letGo} onPress={gone.let} />)
    : what.is === 'reach' ? pair(<View key="away" style={{ flex: 1 }}><Words testID="taught-away" as="quiet" text={TAUGHT.away} max={wide} left still onHandle={gone.let} /></View>)
      : answer && !shows ? pair(<Button key="yes" wide testID={`taught-${answer.id}`} words={answer.words} onPress={() => { if (answer.opens) open(answer.opens); else if (ends.shows) setShows(true); else her.act({ on: id, does: answer.id }); }} />, answer.opens ? <Button key="later" wide second testID="taught-later" words={TAUGHT.later} onPress={() => lay(null)} /> : null) : undefined;
  return (
    <Sheet testID="taught" stands={stands} foot={foot}>
      <Animated.View pointerEvents={waits ? 'none' : 'auto'} style={{ opacity: waits ? line.dims : 1, transitionProperty: 'opacity', transitionDuration: page.comesMs }}>
        {what.is === 'can' ? <Can x={what.x} wide={wide} /> : what.is === 'reach' ? <Reaches x={what.x} wide={wide} /> : what.is === 'end' ? <Ends x={what.x} wide={wide} shows={shows} /> : <Short x={what.x} wide={wide} />}
      </Animated.View>
    </Sheet>
  );
}

const HEADS = ['may', 'asks', 'never'] as const;
function Can({ x, wide }: { x: Ability; wide: number }) {
  const { her } = useHer(), [layout, go] = useTravel(), [mine, setMine] = useState<{ of: Ability; id: string; at: At } | null>(null), at = (r: Ability['rules'][number]) => (mine?.of === x && mine.id === r.id ? mine.at : r.at);
  // the words of a rule are a handle where he may move it; each touch takes it to the next place it may go to
  const row = (key: string, above: number, child: ReactNode, comes = false) => <Animated.View key={key} layout={layout} style={{ marginTop: above }}>{comes ? <Animated.View style={appear(page.comesMs)}>{child}</Animated.View> : child}</Animated.View>;
  const rules = HEADS.flatMap((head, i) => {
    const under = x.rules.filter((r) => at(r) === head);
    return [
      row(head, i ? taught.next : taught.rules, <T as="label" accessibilityRole="header">{TAUGHT.rules[head]}</T>),
      ...under.map((r) => {
        const next = r.to?.length ? r.to[(r.to.indexOf(head) + 1) % r.to.length] : head;
        return row(r.id, taught.says, <Words testID={`rule-${r.id}`} as="older" text={next === head ? r.says : r.says.replace(/^(.*?)([.]?)$/, '[$1]$2')} max={wide} left still onHandle={next === head ? undefined : () => go(() => { setMine({ of: x, id: r.id, at: next }); her.act({ on: r.id, does: 'move', with: next }); })} />);
      }),
      ...(under.length ? [] : [row(`no-${head}`, taught.says, <Words as="older" colour="sub" text={TAUGHT.nothing} max={wide} left still />, true)]),
    ];
  });
  return (
    <View>
      <Words testID="taught-title" as="inside" text={x.says} max={wide} left still />
      {rules}
      {x.runs ? row('runs', taught.runs, <Sentence line={x.runs} />) : null}
      {x.from ? row('from', taught.from, <T as="caption">{x.from}</T>) : null}
    </View>
  );
}

function Reaches({ x, wide }: { x: Reach; wide: number }) {
  return (
    <View>
      <Words testID="taught-title" as="inside" text={x.says} max={wide} left still />
      <T as="label" accessibilityRole="header" style={{ marginTop: taught.rules }}>{TAUGHT.reaches}</T>
      {x.reaches.map((r) => <View key={r} style={{ marginTop: taught.says }}><Words as="quiet" text={r} max={wide} left still /></View>)}
      {x.line ? <Sentence line={x.line} above={taught.runs} /> : null}
    </View>
  );
}

function Ends({ x, wide, shows }: { x: Limit; wide: number; shows: boolean }) {
  return (
    <View>
      <Words testID="taught-title" as="inside" text={twoOf(x.says)[0]} max={wide} left still />
      {x.how ? <View style={{ marginTop: page.gap }}><Words as="older" text={x.how} max={wide} left still /></View> : null}
      {x.shows ? <Fold open={shows}><View style={{ paddingTop: taught.rules }}><Picture name={x.shows.picture} label={x.shows.caption} width={wide} height={taught.picture} /><T as="caption" style={{ marginTop: taught.from }}>{x.shows.caption}</T></View></Fold> : null}
    </View>
  );
}

// a line of the short list that opens is a handle; the others are plain words
function Short({ x, wide }: { x: readonly Limit[]; wide: number }) {
  const { c } = useLook(), { open } = useGlass();
  return x.map((s, i) => <View key={s.id} style={[{ paddingVertical: list.pad }, i ? { borderTopWidth: 1, borderColor: c.line } : null]}><Words testID={`short-${s.id}`} as="older" text={s.how ? `[${s.says}]` : s.says} max={wide} left still onHandle={s.how ? () => open(s.id) : undefined} /></View>);
}
