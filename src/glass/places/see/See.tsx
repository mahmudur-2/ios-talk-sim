// See: he shows her something and asks about it aloud. Three ways in: the camera, his photos, a file (and his newest screenshot, on a phone that has it). What he picks stands large and goes up to her
// at once; the moment she has it, she listens. The ways stand small beside her first line then, above all that is said, so the next one goes up in the same talk. Under it his sights, the newest first.
// Where her side makes a thing of what he shows her, that thing opens instead. A way that this phone does not have is not drawn.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Thing } from '../../../contract/things.ts';
import { gives, holds, list, page, shows, think } from '../../../look/measures.ts';
import { FIRST_LINES, GIVES, SEE } from '../../../look/words.ts';
import type { Given, NotGiven } from '../../../phone/port.ts';
import type { Now } from '../../her.ts';
import { useGlass, useHer } from '../../here.ts';
import { thin } from '../../light/paint.ts';
import { Press, T, useLook } from '../../look.tsx';
import { appear, spins } from '../../move.ts';
import { Picture } from '../../Picture.tsx';
import { Words } from '../../Words.tsx';
import { Page } from '../Page.tsx';
import { isPast, sizeOf } from './shown.ts';
import { Sign } from './signs.tsx';

type From = 'photo' | 'camera' | 'file';
type Shows = (it: Given | NotGiven | null) => Promise<void>;
const WAYS = [['camera', 'camera', SEE.camera], ['photos', 'photo', SEE.photos], ['file', 'file', SEE.file]] as const;      // its sign, where the phone looks, and its word

export function See() {
  const { her, now } = useHer(), { phone, open, writing, over, talk } = useGlass(), [first] = FIRST_LINES.see, sights = now.holds.things.filter((x) => x.lives === 'see' && x.shelf);
  const [past] = useState(() => (isPast(now.sees, now.open, Date.now()) ? now.sees : null)), sees = now.sees === past ? null : now.sees, last = useRef(now.sees);
  const picks = useRef(false), [comes, setComes] = useState<From | null>(null);      // the picker stands there, or his phone makes ready what he took: one that is large, or lies in the cloud, takes a moment
  // She has it, and she listens: a talk begins, or the open one goes on. Not for what she had before he came in here, and not over what he writes or reads
  useEffect(() => { if (now.sees === last.current) return; last.current = now.sees; if (now.sees?.stands === 'has' && !writing && over === null) talk('see'); }, [now.sees, writing, over, talk]);
  const shown: Shows = async (it) => { if (!it) return; if (!her.show || 'not' in it) { her.see(it); return; } const id = await her.show(it); if (id) open(id); };
  const from = (way: From) => { if (picks.current || !phone.pick) return; picks.current = true; setComes(way); her.see(null); void phone.pick(way).finally(() => { picks.current = false; setComes(null); }).then(shown); };      // one picker at a time, however often he touches
  return (
    <Page id="see" first={first} stays={sees !== null} beside={sees && phone.pick ? <Small from={from} comes={comes} /> : null}>
      <View style={{ marginTop: shows.row - page.below }}>{sees ? <Shown key={sees.it.id} {...sees} /> : phone.pick ? <Ways from={from} comes={comes} shown={shown} /> : null}</View>
      {sights.length ? <View style={{ marginTop: page.below }}>{sights.map((x, i) => <Shelved key={x.id} thing={x} first={!i} />)}</View> : null}
    </Page>
  );
}

const never = () => () => {};
function Ways({ from, comes, shown }: { from: (way: From) => void; comes: From | null; shown: Shows }) {
  const { phone: { shots }, size } = useGlass(), shot = useSyncExternalStore(shots?.watch ?? never, () => (shots ? shots.now() : 'no'));
  const all = size.width - 2 * page.side, wide = Math.min(shows.tile[0], Math.floor((all - 2 * shows.gap) / 3)), half = Math.floor((all - shows.gap) / 2), newest = shot && shot !== 'no' ? shot : null;
  // as long as his phone has no screenshot of its own to offer, the camera is the first thing here, and large: one touch, and she sees what he sees
  if (!shots) return (
    <View style={{ gap: shows.gap }}>
      {WAYS.slice(0, 1).map(([id, way, words]) => <Way key={id} id={id} wide={all} high={shows.first} words={words} comes={comes === way} onPress={() => from(way)} />)}
      <View style={{ flexDirection: 'row', gap: shows.gap }}>{WAYS.slice(1).map(([id, way, words]) => <Way key={id} id={id} wide={half} high={shows.next} words={words} comes={comes === way} onPress={() => from(way)} />)}</View>
    </View>
  );
  return (
    <>
      <View style={{ flexDirection: 'row', gap: shows.gap }}>
        <Way id="shot" wide={wide} words={shot === 'no' ? SEE.shots : SEE.newest} when={newest?.when} looks={newest?.looks} onPress={() => { if (newest) void shown({ id: newest.id, name: SEE.newest, looks: newest.looks }); else if (shot === 'no') from('photo'); else void shots.ask(); }} />
        {WAYS.map(([id, way, words]) => (id === 'file' ? null : <Way key={id} id={id} wide={wide} words={words} comes={comes === way} onPress={() => from(way)} />))}
      </View>
      <View style={{ marginTop: shows.row }}><Words as="quiet" text={FIRST_LINES.see[1]} max={page.place} left still onHandle={() => from('file')} testID="see-file" /></View>
    </>
  );
}

// one way in: the picture itself, or a sign on a soft ground, and what it is under it. high: it is a field of its own; then its word stands in it, and the look's own light falls on it from above
function Way({ id, wide, high: own, words, when, looks, comes, onPress }: { id: 'shot' | (typeof WAYS)[number][0]; wide: number; high?: number; words: string; when?: string; looks?: string; comes?: boolean; onPress: () => void }) {
  const { c, shape } = useLook(), high = own ?? Math.round((wide * shows.tile[1]) / shows.tile[0]), sign = { size: shows.sign, colour: c.ink };
  if (own) return (
    <Press testID={`see-${id}`} label={words} onPress={onPress} style={{ width: wide, height: high, borderRadius: shape.block, overflow: 'hidden', backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', gap: shows.caption }}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundImage: `radial-gradient(120% 110% at 50% 0%, ${thin(c.light, 0.2)}, ${thin(c.light, 0.05)} 55%, ${thin(c.light, 0)} 100%)` } as ViewStyle]} />
      {comes ? <Turns {...sign} /> : <Sign id={id} {...sign} />}
      <T as="caption" colour="ink" allowFontScaling={false}>{words}</T>
    </Press>
  );
  return (
    <Press testID={`see-${id}`} label={when ? `${words}, ${when}` : words} onPress={onPress} style={{ width: wide }}>
      {looks ? <Picture name={looks} width={wide} height={high} corners={shape.block} />
        : <View style={{ height: high, borderRadius: shape.block, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>{comes ? <Turns size={shows.sign} colour={c.sub} /> : <Sign id={id} size={shows.sign} colour={c.sub} />}</View>}
      <View style={{ marginTop: shows.caption }}><Words as="caption" text={words} max={wide} left still />{when ? <T as="caption">{when}</T> : null}</View>
    </Press>
  );
}

// the same ways once something of his stands here
function Small({ from, comes }: { from: (way: From) => void; comes: From | null }) {
  const { c } = useLook(), sign = { size: shows.small[0], colour: c.sub };
  return <Animated.View style={[{ flexDirection: 'row', gap: shows.small[1] }, appear(page.comesMs)]}>{WAYS.map(([id, way, words]) => <Press key={id} testID={`see-${id}`} label={words} onPress={() => from(way)}><Round ground={c.soft}>{comes === way ? <Turns {...sign} /> : <Sign id={id} {...sign} />}</Round></Press>)}</Animated.View>;
}
function Round({ ground, children }: { ground: string; children: ReactNode }) {
  const { shape } = useLook();
  return <View style={{ width: gives.area, height: gives.area, borderRadius: Math.min(shape.button, gives.area / 2), backgroundColor: ground, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}
// a ring that is not whole yet, and turns: something of his is on its way
function Turns(sign: { size: number; colour: string }) {
  const { still } = useLook();
  return <Animated.View style={spins(gives.goesMs, still)}><Sign id="goes" {...sign} /></Animated.View>;
}

// What he shows her: the picture whole, or a file's name with its sign. It is dim until she has it, and where that takes a moment a ring turns on it. One that did not get there goes again when he
// touches it; her note says why
function Shown({ it, stands }: NonNullable<Now['sees']>) {
  const { her } = useHer(), { size } = useGlass(), { c, shape, ground } = useLook(), { load } = it, wide = size.width - 2 * page.side, sign = { size: shows.small[0], colour: c.ink };
  const looks = useMemo(() => (load?.kind === 'picture' ? `data:${load.mime};base64,${load.body}` : it.looks), [load, it.looks]), [width, high] = looks ? sizeOf(it.high ?? 1, wide, size.height) : [wide, 0];
  const over: ViewStyle = { justifyContent: 'center', alignItems: looks ? 'center' : 'flex-end', paddingHorizontal: looks ? 0 : shows.gap };      // not over a file's name
  return (
    <Animated.View testID="see-shown" style={[{ width }, appear(page.comesMs)]}>
      <Animated.View style={{ opacity: stands === 'has' ? 1 : shows.dims, transitionProperty: 'opacity', transitionDuration: page.comesMs } as ViewStyle}>
        {looks ? <Picture name={looks} width={width} height={high} corners={shape.block} label={it.name} />
          : <View accessible accessibilityLabel={it.name} style={{ flexDirection: 'row', alignItems: 'center', gap: shows.gap, paddingVertical: shows.file[0], paddingLeft: shows.file[1], paddingRight: gives.area + 2 * shows.gap, borderRadius: shape.block, backgroundColor: c.soft }}><Sign id="file" size={shows.sign} colour={c.sub} /><T as="strong" numberOfLines={2} style={{ flexShrink: 1 }}>{it.name}</T></View>}
      </Animated.View>
      {stands === 'goes' ? <Animated.View pointerEvents="none" accessible accessibilityLabel={GIVES.goes} style={[StyleSheet.absoluteFill, over, appear(page.comesMs, gives.goesMs)]}><Round ground={ground}><Turns {...sign} /></Round></Animated.View> : null}
      {stands === 'not' ? <Press testID="see-again" label={SEE.again} onPress={() => her.see(it)} box={StyleSheet.absoluteFill} style={[StyleSheet.absoluteFill, over]}><Round ground={ground}><Sign id="again" {...sign} /></Round></Press> : null}
    </Animated.View>
  );
}

function Shelved({ thing: x, first }: { thing: Thing; first: boolean }) {
  const { c } = useLook(), { open, size } = useGlass(), beside = x.picture ? holds.picture + holds.pictureGap : 0;
  return (
    <View style={first ? null : { borderTopWidth: 1, borderColor: c.line }}>
      <Press label={`${x.called ?? x.title}. ${x.shelf}`} testID={`shelf-${x.id}`} onPress={() => open(x.id)} style={{ paddingTop: first ? 0 : list.shelf, paddingBottom: list.shelf, flexDirection: 'row', alignItems: 'center', gap: holds.pictureGap }}>
        {x.picture ? <Picture name={x.picture} width={holds.picture} height={holds.picture} /> : null}
        <View><Words as="older" text={x.called ?? x.title} max={size.words - beside} left still /><T as="quiet" style={{ marginTop: think.says }}>{x.shelf}</T></View>
      </Press>
    </View>
  );
}
