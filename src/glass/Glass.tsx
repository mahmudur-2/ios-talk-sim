// The root of the screens. It holds what is one thing everywhere: the page's fill, her light (one body that travels between the page, the top
// of a sheet and her seat in the bar), the bar, and what lies over a page. Every screen stands in its own folder and takes what it needs from
// three hooks: useLook (look.tsx), useHer and useGlass (here.ts).
import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { NOTHING } from '../contract/things.ts';
import { BODIES } from '../look/bodies.ts';
import { bar, light, page, sheet } from '../look/measures.ts';
import { closedTo, PLACES } from '../look/places.ts';
import type { PlaceId, Where } from '../look/places.ts';
import type { Look as Chosen } from '../look/store.ts';
import { WORDS } from '../look/words.ts';
import { pressTransform } from '../look/motion.ts';
import type { Phone } from '../phone/port.ts';
import { Ask } from './Ask.tsx';
import { carried, FOLDS, goesBack, isThing, seatDoes, SHEETS } from './back.ts';
import { Bar } from './bar/Bar.tsx';
import type { BarLook } from './bar/Bar.tsx';
import { pillBottomOffset, slotCentres } from './bar/geometry.ts';
import { About } from './behind/About.tsx';
import { Door } from './behind/Door.tsx';
import { Names } from './behind/Names.tsx';
import { useBorn } from './born.ts';
import { Flights, useFly } from './Fly.tsx';
import type { HerPlace } from './Fly.tsx';
import { lost, shutIn } from './her.ts';
import type { Her, Now } from './her.ts';
import { GlassHere, HerHere } from './here.ts';
import type { Glass as Whole, HerSpot, Over } from './here.ts';
import { Answer } from './home/Answer.tsx';
import { Earlier } from './home/Earlier.tsx';
import { useExchange } from './home/exchange.ts';
import { Exchange } from './home/Exchange.tsx';
import { Holds } from './home/Holds.tsx';
import { Home } from './home/Home.tsx';
import { WritingLine } from './home/WritingLine.tsx';
import { Open } from './kinds/Open.tsx';
import { Receipt } from './kinds/Receipt.tsx';
import { Light, stateIndex } from './light/Light.tsx';
import type { LightState } from './light/Light.tsx';
import { over as laidOn, thin } from './light/paint.ts';
import { LookOf, useLook } from './look.tsx';
import type { HerVoice } from './loud.ts';
import { comes, leaves, run } from './move.ts';
import { usePoints } from './points.ts';
import { Place } from './places/Place.tsx';
import { drawnOf } from './places/work.ts';
import { Stand } from './stand/Stand.tsx';

const OVERS = { earlier: Earlier, holds: Holds, answer: Answer, names: Names, about: About, door: Door, 'about-door': About, stand: Stand };
const ORDER: readonly Where[] = [PLACES[0].id, PLACES[1].id, 'home', PLACES[2].id, PLACES[3].id];   // as they stand on the bar
type Shown = { at: Where; n: number; side: number; leaves?: true };

// at, over, writing: where it opens. The app opens on Home; a picture or a message of hers may open it elsewhere. children: what the start file lays
// over everything (the mockup's own signs); they can use the three hooks. The app lays nothing
export type GlassProps = { her: Her; phone: Phone; at?: Where; over?: Over; writing?: boolean; caption?: string; children?: ReactNode };
export function Glass(p: GlassProps) {
  const [look, setLook] = useState<Chosen>(p.phone.look.now), still = useReducedMotion(), choose = useCallback((l: Chosen) => { setLook(l); p.phone.look.keep(l); }, [p.phone]);
  const [stands, onStand] = useState(p.over === 'stand');                  // on the stand it is always dark
  return <GestureHandlerRootView style={styles.full}><SafeAreaProvider><LookOf id={look.id} mode={stands ? 'dark' : look.mode} still={still} choose={choose}><Screen {...p} onStand={onStand} /></LookOf></SafeAreaProvider></GestureHandlerRootView>;
}

function Screen({ her, phone, at: first = 'home', over: lies = null, writing: writes = false, caption, children, onStand }: GlassProps & { onStand: (on: boolean) => void }) {
  const l = useLook(), { c, d, mode, t, still } = l, { enter, move } = t.motion;
  const { width, height } = useWindowDimensions(), insets = useSafeAreaInsets(), top = insets.top || page.top, safe = insets.bottom || page.bottom;
  const [now, setNow] = useState<Now>(her.now), [pages, setPages] = useState<readonly Shown[]>([{ at: first, n: 0, side: 0 }]), at = pages[pages.length - 1].at;
  const [over, setOver] = useState<Over>(lies), [laid, setLaid] = useState<Over>(lies), [writing, setWriting] = useState(writes), [asks, setAsks] = useState<string>(), [lines, setLines] = useState(1), [keys, setKeys] = useState(0);
  const waits = useRef(false);                                               // her door lies over the line he was writing
  const [words, setWords] = useState(''), lay = useCallback((o: Over, all = '') => { setOver((was) => (o === null && was === 'about-door' ? 'about' : o)); setWords(all); }, []);
  const [names, setNames] = useState(false), [landed, setLanded] = useState(true), [needs, need] = useState(0), [goes, setGoes] = useState<(words: string) => void>(), [lent, put] = useState<HerSpot | null>(null), [paged, covers] = useState(false);          // names: the four names are back while a talk goes on, for one touch (back.ts); paged: a page she made fills the screen
  useEffect(() => { setNow(her.now()); return her.watch(setNow); }, [her]);
  useEffect(() => phone.keyboard(setKeys), [phone]);
  useEffect(() => { her.writes(writing); }, [her, writing]);
  // the Action button opens a talk also while he writes, or while one of her sheets lies here: nothing may hide that she hears him, nor the way to end it, and no line comes back over a talk
  useEffect(() => { if (now.open) { waits.current = false; setOver((was) => (SHEETS.includes(was) ? null : was)); } else setNames(false); }, [now.open]);
  // his line in a talk is for one turn, and no line lies over an open ear: the pen shuts it, and whatever opens it again takes the line away. Words that come back to him in a talk, because home was gone in that
  // moment, bring the line back with them
  const had = useRef(now.draft);
  useEffect(() => { if (now.open && now.ear !== 'shut') setWriting(false); }, [now.open, now.ear]);
  useEffect(() => { if (now.open && !writing && now.draft && !had.current) setWriting(true); had.current = now.draft; }, [now.open, now.draft, writing]);
  // what he sent here out of another app stands in his line, so the line is there, whatever lay here
  const gifts = now.given.length, gave = useRef(0);
  useEffect(() => { if (gifts > gave.current && !writing) { setOver(null); setWriting(true); } gave.current = gifts; }, [gifts, writing]);
  useEffect(() => { if (pages.length < 2) return; const x = setTimeout(() => setPages((ps) => ps.slice(-1)), page.leavesMs + 20); return () => clearTimeout(x); }, [pages]);
  useEffect(() => { if (over !== null) { setLaid(over); setNames(false); return; } const x = setTimeout(() => setLaid(null), 420); return () => clearTimeout(x); }, [over]);   // what lay there folds away before it goes
  useEffect(() => { onStand(over === 'stand'); if (over !== 'stand') put(null); }, [over, onStand]);
  const listens = now.open && now.state === 'listening', asking = now.ask !== null && !writing, [asksHigh, setAsksHigh] = useState(0);      // asking: a card waits for his yes, and everything makes room for it

  // her light: her state, his loudness and hers
  const state = useSharedValue(0), his = useSharedValue(0), voice = useSharedValue<HerVoice>(null), dim = useSharedValue(1), ear = useSharedValue(1);      // ear: how open it is; while it is shut nothing comes in to her
  useEffect(() => her.hear({ his: (n) => { his.value = n; }, hers: (v) => { voice.value = v; } }), [her, his, voice]);
  const shows: LightState = now.away ? 'away' : now.state === 'idle' ? 'rest' : now.state;
  useEffect(() => { state.value = stateIndex(shows); }, [shows, state]);
  useEffect(() => { const shut = now.open && now.ear === 'shut'; dim.value = withTiming(paged && !now.open ? 0 : shut ? 0.55 : 1, { duration: 200 }); ear.value = withTiming(shut ? 0 : 1, { duration: 200 }); }, [now.open, now.ear, paged, dim, ear]);

  // where she is: on the page at one of three spots, or in her seat (seat 1), in a place and, while a talk is open, under a page of hers (rides); corner: while he writes in a place the pill is a field, and she waits at the top right
  // on a short phone, or over a sentence that needs the room, she is smaller, before anything lies on anything; her upper edge stays where it is
  const pill = pillBottomOffset(safe, bar.bottomTuck, bar.bottomMin), upper = Math.round(height * light.homeAt) - light.stage / 2, room = height - pill - bar.height - page.talk - needs - page.under - upper;
  const cornerX = width - page.side - light.seat / 2, cornerY = top + page.first + 17;
  const whole = Math.max(light.least, Math.min(1, height / page.short, room / light.stage)), under = Math.round(upper + light.stage * whole), stageY = Math.round(upper + (light.stage * whole) / 2), seatY = height - pill - bar.height / 2, small = light.seat / BODIES[d.body].seat;
  const spot = lent ? 'lent' : over === 'names' ? 'names' : over !== null || ((writing || asking) && at === 'home') ? 'small' : 'home', rides = carried(over, now.open), sits = (at !== 'home' && over === null) || rides;
  const ends = now.open && (names || writing) && !rides, endsHigh = ends ? bar.end.size + bar.end.over : 0;                     // the four names, or his line, stand in the bar while a talk goes on: her End stands over them, and the words make room
  const [down, size] = height < page.short ? light.names.short : [light.names.down, light.names.size];
  const spotY = lent ? lent.y : spot === 'names' ? stageY + down : spot === 'small' ? light.smallAt : stageY, spotX = lent ? lent.x - width / 2 : 0, dots = lent !== null && 'dot' in lent;
  const spotScale = lent ? ('dot' in lent ? lent.dot / BODIES[d.body].seat : lent.stage / light.stage) : spot === 'names' ? size : spot === 'small' ? light.small : whole;
  const seat = useSharedValue(sits ? 1 : 0), pageY = useSharedValue(spotY), pageScale = useSharedValue(spotScale), corner = useSharedValue(writing && sits ? 1 : 0), pull = useSharedValue(0);
  const pageX = useSharedValue(spotX), dot = useSharedValue(dots ? 1 : 0), form = useDerivedValue(() => Math.max(seat.value, dot.value));   // form: she is drawn as she is in her seat, also as the smallest dot
  const seatX = useSharedValue(0), seatScale = useSharedValue(1), wet = useSharedValue(first === 'home' ? 1 : 0), covered = useSharedValue(0), rises = useSharedValue(0);
  const was = useRef({ at, sits, spotX, spotY, spotScale }), slow = lent?.ms;
  useEffect(() => {
    const before = was.current;
    was.current = { at, sits, spotX, spotY, spotScale };
    if (before.sits !== sits) {                                            // a sheet lifts her out of her seat, or lets her down into it; on his way Home go() does it
      if (!sits) { pageX.value = spotX; pageY.value = spotY; pageScale.value = spotScale; }     // where she rises to
      if (at !== 'home' || before.at === 'home') seat.value = run(sits ? 1 : 0, sits ? move : enter, seatY - spotY, still);
    } else if (before.spotX !== spotX || before.spotY !== spotY || before.spotScale !== spotScale) {
      const m = spot === 'home' ? move : enter, far = Math.abs(before.spotY - spotY), to = (v: number) => (slow && !still ? withTiming(v, { duration: slow }) : run(v, m, far, still));
      pageX.value = to(spotX); pageY.value = to(spotY); pageScale.value = to(spotScale); dot.value = to(dots ? 1 : 0);
    }
  }, [at, sits, spot, spotX, spotY, spotScale, dots, slow, seatY, enter, move, still, seat, pageX, pageY, pageScale, dot]);
  useEffect(() => { corner.value = run(writing && sits ? 1 : 0, move, seatY, still); }, [writing, sits, move, seatY, still, corner]);

  const go = useCallback((to: Where) => {
    setNames(false);
    if (to === at) return;
    const side = ORDER.indexOf(to) > ORDER.indexOf(at) ? 1 : -1;
    setPages((ps) => { const p = ps[ps.length - 1]; return [{ ...p, side, leaves: true }, { at: to, n: p.n + 1, side }]; });
    setLanded(to !== 'home'); setOver(null); setWriting(false); rises.value = to === 'home' ? 1 : 0;
    if (at === 'home') seat.value = run(1, move, seatY - stageY, still);
  }, [at, seat, rises, move, seatY, stageY, still]);
  // coming Home she rises out of her seat once the drop has reached it, and her sentence comes when she has landed
  useAnimatedReaction(() => rises.value === 1 && wet.value > 0.98, (is, before) => { if (is && !before) { rises.value = 0; seat.value = run(0, enter, seatY - stageY, still); } }, [enter, seatY, stageY, still]);
  useAnimatedReaction(() => seat.value < 0.04 && rises.value === 0, (is, before) => { if (is && before === false) scheduleOnRN(setLanded, true); }, []);
  const travels = useAnimatedStyle(() => {
    const s = seat.value, k = corner.value, x = seatX.value * (1 - k) + (cornerX - width / 2) * k, y = seatY + (cornerY - seatY) * k;
    return {
      opacity: dim.value * (1 - Math.min(1, Math.max(0, s)) * Math.min(1, Math.max(0, covered.value)) * (1 - k)),
      transform: [{ translateX: pageX.value * (1 - s) + x * s }, { translateY: (pageY.value + pull.value) * (1 - s) + y * s }, { scale: pageScale.value + (small * (k + (1 - k) * seatScale.value) - pageScale.value) * s }],
    };
  });
  // where she is, for the point that travels to her or comes out of her: on the page the place of its string, in her seat her middle
  const herPlace = useDerivedValue<HerPlace>(() => { const s = seat.value; return { x: width / 2 + pageX.value * (1 - s) + seatX.value * s, y: (pageY.value + pull.value) * (1 - s) + seatY * s, k: pageScale.value * (1 - s) }; });
  const signs = useMemo(() => { const c = slotCentres(width - 2 * bar.sideInset, ORDER.length), y = seatY - (bar.labelGap + bar.labelLine) / 2; return Object.fromEntries(PLACES.map((p) => [p.id, [bar.sideInset + c[ORDER.indexOf(p.id)], y]])) as unknown as Record<PlaceId, readonly [number, number]>; }, [width, seatY]);
  const { fly, flights } = useFly(signs), [answers, setAnswers] = useState<{ id: PlaceId }>();

  // on Home a finger pulls the page: up to what she holds, down to the earlier talk. She follows at half its speed, and the finger may begin on her. Above a sheet
  // it takes the sheet down with her, and the sheet falls as from its own head
  const { rewind } = t.motion, holds = now.can.includes('holds'), pulls = at === 'home' && over === null && !writing, lifts = over !== null && over !== 'stand' && !FOLDS.includes(over) && !paged;
  const drag = useMemo(() => lifts
    ? Gesture.Pan().hitSlop({ top: 0, height: sheet.from }).activeOffsetY(12).failOffsetX([-24, 24]).onUpdate((e) => { pull.value = Math.max(0, e.translationY); })
      .onEnd((e) => { pull.value = run(0, rewind, page.pull, still); if (e.translationY > sheet.letGo || e.velocityY > sheet.flick) scheduleOnRN(lay, null); })
    : Gesture.Pan().enabled(pulls).activeOffsetY([-12, 12]).failOffsetX([-24, 24])
    .onUpdate((e) => { pull.value = (e.translationY < 0 && !holds ? 0.12 : 0.5) * e.translationY; })
    .onEnd((e) => { const y = e.translationY; pull.value = run(0, rewind, page.pull, still); if (y > page.pull) scheduleOnRN(setOver, 'earlier'); else if (y < -page.pull && holds) scheduleOnRN(setOver, 'holds'); }), [pulls, lifts, lay, holds, rewind, still, pull]);

  // every touch that begins a talk. Its soft tick comes before the microphone opens, for an iPhone keeps ticks silent as long as that is open. Without a way to her it leads to the page where he gives it,
  // and so does a line he sends; the line he was writing is there again, with his words, when that page has gone
  const talk = useCallback((by?: string) => { setNames(false); setWriting(false); const n = her.now(); if (n.open) return; if (n.door !== 'reading') phone.tick('soft'); if (lost(n)) { waits.current = writing; lay('door'); } else her.touch(by); }, [her, phone, lay, writing]);
  useEffect(() => { if (over === 'door' || !waits.current) return; waits.current = false; if (over === null) setWriting(true); }, [over]);
  const open = useCallback((id: string, as?: 'receipt') => { if (id === 'home' || PLACES.some((x) => x.id === id)) go(id as Where); else setOver(as ? { thing: id, receipt: true } : { thing: id }); }, [go]);
  // what she draws for him while they talk opens by itself, once, and the talk goes on over it: he asked to see it. Where he writes, or looks at something that is no drawing, it waits in Think, and so does
  // all that she held before he could ask
  const knew = useRef<readonly string[] | null>(null);
  useEffect(() => {
    if (now.holds.things === NOTHING.things) return;                       // she has not said yet what she holds
    const { all, knows, fresh } = drawnOf(now.holds.things, knew.current);
    knew.current = knows;
    if (fresh && now.open && !writing && now.ask === null && (over === null || (typeof over === 'object' && all.includes(over.thing)))) open(fresh);
  }, [now.holds]);
  const write = useCallback((on: boolean, words?: string, to?: (words: string) => void) => { setWriting(on); setAsks(words); setGoes(() => to); if (!on) setLines(1); }, []);   // an open talk goes on: his line is its next turn
  const earlier = useCallback(() => { if (Math.abs(pull.value) <= 2 && her.now().earlier.lines.length) lay('earlier'); }, [her, pull, lay]);      // a pull that began on her words is no touch, and before their first talk there is nothing to open
  const glass: Whole = useMemo(() => ({
    at, go, over, lay, earlier, whole: words, open, writing, write, asks, goes, talk, phone, landed, pull, need, fly, put, covers, caption,
    size: { width, height, top, safe, keys, under: spot === 'small' ? page.written : under + page.under, line: spot === 'small' ? page.written : under + page.talk, above: pill + bar.height + bar.fieldLine * (writing ? lines - 1 : 0) + page.talk + (writing && keys ? keys + bar.overKeys - pill : 0) + (asking ? asksHigh + page.gap : 0) + endsHigh, foot: rides ? pill + bar.height + page.gap : 0, words: Math.min(page.words, width - 2 * page.side) },
  }), [at, go, over, lay, earlier, words, open, writing, write, asks, goes, talk, phone, landed, pull, fly, caption, width, height, top, safe, keys, lines, spot, under, pill, rides, asking, asksHigh, endsHigh]);
  const { exchange, turned } = useExchange(now, at, writing), both = useMemo(() => ({ her, now, exchange, turned }), [her, now, exchange, turned]);

  const look: BarLook = useMemo(() => ({
    bubble: c.accent, ink: c.onAccent, rest: laidOn(thin(c.ink, bar.restInkAlpha[mode]), l.ground), strong: c.ink, ground: l.ground, rim: d.rim[mode], edge: d.edge[mode], shadow: d.shadow[mode], signal: c.signal, foot: over === 'answer' || isThing(over) ? l.ground : over === 'about' ? c.page : l.foot, letters: d.letters, press: pressTransform(t.motion.press, true, still),
  }), [c, d, t, mode, still, over, l.ground, l.foot]);
  const signals = useMemo(() => now.holds.things.flatMap((x) => (x.stands === 'yes' && x.lives ? [x.lives] : [])), [now.holds]), talks = now.open && !writing && (!names || rides);
  const born = useBorn(now.holds.things, { said: now.his !== '' && over === null, his: [width / 2, at === 'home' ? glass.size.line + page.talk / 2 : height - glass.size.above - page.talk / 2], names: !talks && !writing && over === null, home: !sits, fly, shut: closedTo(now.can), answers: (id) => setAnswers({ id }) });
  const points = usePoints(now.holds.things, now.news, laid, [...born, ...flights.flatMap((f) => (f.of ? [f.of] : []))]);

  // where a finger meets her. A pull that began on her is no touch. Over what lies on the page she is the way back (back.ts). While he writes, a touch on her leads back to talking: she stops for it, or hears him (again)
  const back = goesBack(over, now.open), touched = () => { if (Math.abs(pull.value) > 2) return; if (back) lay(null); else if (!now.open || (writing && listens)) talk(); else { setNames(false); setWriting(false); her.touch(); } }, does = seatDoes(now.open, names, at, over);
  const says = WORDS.states[now.away ? 'away' : now.state], called = !now.open || now.state === 'idle' || (listens && writing) ? WORDS.light.rest : listens ? WORDS.light.talking : WORDS.light.cutIn;
  const [herX, herY, reach] = sits ? [cornerX, cornerY, light.seat] : [width / 2, spotY, Math.max(88, 280 * spotScale)];
  // in a place her seat in the bar takes the touch; while he writes there the pill is his field, and she takes it in her corner
  const hers = (sits && !writing) || over === 'stand' ? null : <Pressable testID="light" accessibilityRole="button" accessibilityLabel={back ? WORDS.back : called} aria-valuetext={says}
    onPress={touched} style={{ position: 'absolute', left: herX - reach / 2, top: herY - reach / 2, width: reach, height: reach, borderRadius: reach / 2 }} />;

  const folds = laid === 'holds' || laid === 'earlier';                    // two texts in one spot never cross: Home's words wait until the list is gone
  return (
    <HerHere.Provider value={both}><GlassHere.Provider value={glass}>
      <View style={[styles.full, { backgroundColor: c.page }]}>
        {d.fill[mode] ? <View style={[StyleSheet.absoluteFill, { backgroundImage: d.fill[mode] } as ViewStyle]} /> : null}
        <GestureDetector gesture={drag}><View pointerEvents={lifts ? 'auto' : 'box-none'} style={StyleSheet.absoluteFill}>
          <Animated.View pointerEvents={over === null ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, { opacity: over === null ? 1 : 0, transitionProperty: 'opacity', transitionDuration: over !== null ? page.quickMs : folds ? page.comesMs - page.foldsMs : page.comesMs, transitionDelay: over === null && folds ? page.foldsMs : 0 }]}>
          {pages.map((p) => (
            <Animated.View key={p.n} pointerEvents={p.leaves ? 'none' : 'box-none'} style={[StyleSheet.absoluteFill, p.leaves ? leaves(p.side, still) : p.n ? comes(p.side, still) : null]}>
              {p.at === 'home' ? <Home /> : <Place id={p.at} />}
            </Animated.View>
          ))}
          <Exchange />
          </Animated.View>
          {laid === null ? null : typeof laid === 'string' ? createElement(OVERS[laid]) : laid.receipt ? <Receipt id={laid.thing} /> : <Open id={laid.thing} />}
          {writing ? <Pressable accessibilityLabel={WORDS.close} style={StyleSheet.absoluteFill} onPress={() => write(false)} /> : null}
          <View pointerEvents={paged ? 'none' : 'box-none'} style={StyleSheet.absoluteFill}>
            {rides ? <Pressable testID="above" accessible={false} style={styles.above} onPress={() => { if (Math.abs(pull.value) <= 2) lay(null); }} /> : null}
            {hers}
          </View>
        </View></GestureDetector>
        <Ask on={asking} foot={pill + bar.height + page.gap + endsHigh} onHigh={setAsksHigh} />
        <Bar width={width} safe={safe} look={look} at={at} closed={shutIn(now)} signals={signals} answers={answers} still={still} aside={over !== null && !FOLDS.includes(over) && !rides} fades={at !== 'home' || over !== null}
          talk={talks ? { ear: now.ear } : null} ends={ends} seat={does} called={does === 'turn' ? called : WORDS.seat[does]} seated={rides} says={says} field={writing ? { lines, node: <WritingLine onLines={setLines} /> } : null} lift={writing && keys ? keys + bar.overKeys - pill : 0}
          seatX={seatX} seatScale={seatScale} wet={wet} covered={covered}
          onPlace={(to) => { phone.tick('tap'); go(to); }} onHome={() => go('home')} onSeat={() => { phone.tick('tap'); if (does === 'turn') her.touch(); else if (does === 'home') go('home'); else if (does === 'write') write(true); else setNames(does === 'names'); }}
          onHold={() => { if (now.open) setNames(false); else talk(); }} onEar={() => her.ear?.(now.ear === 'shut')} onPen={() => { if (rides) setOver(null); write(true); }} onEnd={her.end} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: width / 2 - light.stage / 2, top: -light.stage / 2 }, travels]}>
          <Light body={d.body} mode={mode} state={state} his={his} voice={voice} seat={form} points={points} still={still} ear={ear} />
        </Animated.View>
        <Flights all={flights} her={herPlace} />
        {children}
      </View>
    </GlassHere.Provider></HerHere.Provider>
  );
}

// above: the dark over a page of hers. While she sits in the bar under that page, a touch there leads back, as one on her small light in the middle of it does otherwise
const styles = StyleSheet.create({ full: { flex: 1 }, above: { position: 'absolute', top: 0, left: 0, right: 0, height: sheet.from } });
