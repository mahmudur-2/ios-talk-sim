// The bar: a floating pill with four places and, in its middle, her seat. Its movement is given and is not tuned here: three circles run
// after one another on springs and read as one drop, the drop melts into the circle in the middle and pinches off it. One loop steps every
// spring by the time that really passed, on the thread that draws, and writes numbers; the pieces only read them. Nothing crosses to the
// other thread while a finger moves: a place is chosen on release, and the loop sleeps once everything is still.
// - A tap is the phone's own press; a drag begins after 12 px sideways.
// - Where the drop stands is decided on the thread that draws. The app's thread only says what happened there: a finger came or left, he is somewhere else.
//   What the app reads of these values is what that thread told it last; while it decided by them, a press could start the drop twice, or take it out of a
//   drag that had just begun. So the app's thread reads none of them (bar.test.ts).
// - Nothing stays held. Without a finger the drop goes back to where he is, and only there the loop sleeps: a drag or a press that loses its end lets go, a
//   name that goes away under the finger lets go, a place that does not open gives the drop back, and at rest no neck ties it to her seat.
// - The drop rests in her seat while he is on Home (the accent stands there, with the pen): a press lets it run out of the seat to the
//   place, a press on the seat lets it run back. That is all that is new against the given bar, with `wet` (the accent in the seat) and the
//   shape of a talk (the pill draws together: ear, middle, pen, end).
// - What the pill stands on belongs to it: the page fades out under it, and that fade rides along when the pill steps aside or up to a keyboard.
// - An updater reads its shared values itself; a helper that reads one hides it from Reanimated, and the style would never move again.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, runOnUI, useAnimatedStyle, useFrameCallback, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { bar, fly, page } from '../../look/measures.ts';
import { PLACES } from '../../look/places.ts';
import type { PlaceId, Where } from '../../look/places.ts';
import { WORDS } from '../../look/words.ts';
import { thin } from '../light/paint.ts';
import { appear } from '../move.ts';
import { makeFinger } from './finger.ts';
import type { Acts } from './finger.ts';
import type { SeatDoes } from '../back.ts';
import { facingCircle, leadCap, neckShape, pillBottomOffset, plusFillet, plusGap, slotCentres, smooth, springStep, stepPlusJoin, stretchOf } from './geometry.ts';
import type { Neck } from './geometry.ts';
import { EarSign, EndSign, Mark, PenSign, PlaceSign } from './signs.tsx';

const [LEAD, MIDDLE, TAIL] = bar.bubble, R1 = MIDDLE / 2, R2 = TAIL / 2, MID = bar.height / 2, SEAT_R = bar.plus / 2;
const { substep: SUB, springs: SPRINGS, fillet: FILLET, swell: SWELL, stretchVelocity: STRETCH_V, stretchMax: STRETCH_MAX, stretchSquash: SQUASH, dragSlop: SLOP, plusReach: REACH, plusOverlap: OVERLAP, plusPull: PULL } = bar;
const KICKS = { join: bar.plusJoinKick, snap: bar.plusSnapKick };
const DRAG_FAIL_Y = 2 * SLOP, STALL_S = 4, ASTRAY_S = 0.9, QUIET_FRAMES = 12;
const SLOTS = 5, SEAT = 2, TABS = [0, 1, 3, 4];                         // the seat stands in the middle and is an action, never a place
const slotOf = (at: Where) => (at === 'home' ? -1 : TABS[PLACES.findIndex((p) => p.id === at)]);
const SEAT_SWELL = (bar.plus / LEAD - 1) / SWELL;                       // the drop at rest in the seat is exactly as large as the seat
const AT_ONCE = { delayPressIn: 0 } as object;                          // a browser's Pressable would wait 50 ms before it says that a finger is down
const COLUMN_TOP = (bar.column - (bar.icon + bar.labelGap + bar.labelLine)) / 2, END_Y = -bar.end.size - bar.end.over;

export type BarLook = { bubble: string; ink: string; rest: string; strong: string; ground: string; rim: string; edge: string | null; shadow: string | null; signal: string; foot: string; letters: string; press: { scale: number; opacity: number } };
export type BarProps = {
  width: number; safe: number;                                           // the screen's width; its safe area at the bottom
  look: BarLook; at: Where; closed?: readonly PlaceId[]; signals?: readonly PlaceId[];   // signals: something in these waits for his yes
  answers?: { id: PlaceId };                                             // a point has just fallen onto this sign: it gives way like something he presses
  aside?: boolean; fades?: boolean; still?: boolean;                     // stepped below the edge; a page runs on under it; the phone asks for less movement
  field?: { lines: number; node: ReactNode } | null; lift?: number;      // the pill as a writing line, so many lines high; how far a keyboard lifts it
  talk: null | { ear: 'open' | 'shut' | 'none' };                        // the shape of a talk, or the four names; ear none: this build cannot close it
  ends?: boolean;                                                        // the four names, or his line, stand there while a talk goes on: its End stands over them
  seat: SeatDoes; called: string;                                        // what a touch on her seat does, and what it is called. On Home the pen stands in it for `write`, her mark for the others
  seated?: boolean;                                                      // she herself sits there, also while he is on Home: then no accent stands in it
  says?: string;                                                         // what she does now, read aloud with her seat
  // what her light needs to sit in the seat, written by the loop: where it is (px from the middle), how it is squeezed, how wet it is (the
  // accent stands in it), and how far a drop that passes covers her (she is her mark then)
  seatX: SharedValue<number>; seatScale: SharedValue<number>; wet: SharedValue<number>; covered: SharedValue<number>;
  onPlace: (id: PlaceId) => void; onHome: () => void; onSeat: () => void; onHold: () => void; onEar?: () => void; onPen: () => void; onEnd: () => void;
};

const chosenIcon = (c: number, hit: number, press: BarLook['press']) => { 'worklet'; return { opacity: 1 - (1 - press.opacity) * hit, transform: [{ translateY: c * bar.iconDrop }, { scale: 1 - (1 - press.scale) * hit }] }; };
const chosenLabel = (c: number) => { 'worklet'; return { opacity: Math.max(0, 1 - bar.labelFade * c), transform: [{ translateY: -bar.labelRise * c }] }; };
function useChosenStyles(chosen: SharedValue<number[]>, hit: SharedValue<number>, hitAt: SharedValue<number>, press: BarLook['press']) {
  const i0 = useAnimatedStyle(() => chosenIcon(chosen.value[0] ?? 0, hitAt.value === 0 ? hit.value : 0, press)), i1 = useAnimatedStyle(() => chosenIcon(chosen.value[1] ?? 0, hitAt.value === 1 ? hit.value : 0, press));
  const i3 = useAnimatedStyle(() => chosenIcon(chosen.value[3] ?? 0, hitAt.value === 3 ? hit.value : 0, press)), i4 = useAnimatedStyle(() => chosenIcon(chosen.value[4] ?? 0, hitAt.value === 4 ? hit.value : 0, press));
  const l0 = useAnimatedStyle(() => chosenLabel(chosen.value[0] ?? 0)), l1 = useAnimatedStyle(() => chosenLabel(chosen.value[1] ?? 0));
  const l3 = useAnimatedStyle(() => chosenLabel(chosen.value[3] ?? 0)), l4 = useAnimatedStyle(() => chosenLabel(chosen.value[4] ?? 0));
  return { icons: [i0, i1, i3, i4], labels: [l0, l1, l3, l4] };
}

// a neck: its connector, the row inside it, and the two cut-outs that carve its waist, each with the pill's ground and the resting row
const cutStyle = (n: Neck | null, sign: 1 | -1) => {
  'worklet';
  if (!n) return { width: 0, height: 0 };
  return { width: 2 * n.rc, height: 2 * n.rc, borderRadius: n.rc, transform: [{ translateX: n.xc - n.rc - n.x0 }, { translateY: n.top + sign * n.yo - n.rc }] };
};
const cutInnerStyle = (n: Neck | null, sign: 1 | -1) => { 'worklet'; return n ? { transform: [{ translateX: -(n.xc - n.rc) }, { translateY: -(MID + sign * n.yo - n.rc) }] } : {}; };
function useNeckStyles(neck: SharedValue<Neck | null>, shown: SharedValue<number>) {
  const holder = useAnimatedStyle(() => {
    const n = neck.value;
    if (!n) return { opacity: 0, width: 0, height: 0 };
    return { opacity: shown.value, width: n.x1 - n.x0, height: 2 * n.top, transform: [{ translateX: n.x0 }, { translateY: MID - n.top }] };
  });
  const inner = useAnimatedStyle(() => { const n = neck.value; return n ? { transform: [{ translateX: -n.x0 }, { translateY: -(MID - n.top) }] } : {}; });
  const top = useAnimatedStyle(() => cutStyle(neck.value, -1)), topInner = useAnimatedStyle(() => cutInnerStyle(neck.value, -1));
  const bottom = useAnimatedStyle(() => cutStyle(neck.value, 1)), bottomInner = useAnimatedStyle(() => cutInnerStyle(neck.value, 1));
  return { holder, inner, top, topInner, bottom, bottomInner };
}

export function Bar({ width, safe, look, at, closed = [], signals = [], answers, aside = false, fades = false, still = false, field = null, lift = 0, talk, ends = false, seat, called, seated = false, says, seatX, seatScale, wet, covered, onPlace, onHome, onSeat, onHold, onEar, onPen, onEnd }: BarProps) {
  const pillWidth = width - 2 * bar.sideInset, bottom = pillBottomOffset(safe, bar.bottomTuck, bar.bottomMin);
  const centres = useMemo(() => slotCentres(pillWidth, SLOTS), [pillWidth]), plusX = centres[SEAT];
  const tabCentres = useMemo(() => TABS.map((i) => centres[i]), [centres]);
  const focused = slotOf(at), home = focused >= 0 ? centres[focused] : plusX;

  // what the loop steps (the order is the given bar's; what is ours stands behind it)
  const x0 = useSharedValue(home), x1 = useSharedValue(home), x2 = useSharedValue(home);
  const v0 = useSharedValue(0), v1 = useSharedValue(0), v2 = useSharedValue(0);
  const target = useSharedValue(home), follow = useSharedValue(0);
  const swell = useSharedValue(0), swellV = useSharedValue(0), swellTarget = useSharedValue(0);
  const pull = useSharedValue(0), pullV = useSharedValue(0);
  const pscale = useSharedValue(1), pscaleV = useSharedValue(0), pscaleTarget = useSharedValue(1);
  const joined = useSharedValue(0);
  const shown = useSharedValue(focused >= 0 ? 1 : 0), shownV = useSharedValue(0), shownTarget = useSharedValue(focused >= 0 ? 1 : 0);
  const chosenIdx = useSharedValue(focused);
  const chosen = useSharedValue<number[]>(Array.from({ length: SLOTS }, (_, i) => (i === focused ? 1 : 0))), chosenV = useSharedValue<number[]>(Array.from({ length: SLOTS }, () => 0));
  const leadW = useSharedValue<number>(LEAD), leadH = useSharedValue<number>(LEAD);
  const neck01 = useSharedValue<Neck | null>(null), neck12 = useSharedValue<Neck | null>(null), neckP = useSharedValue<Neck | null>(null);
  const mode = useSharedValue(0);                                         // 0 idle, 1 a drag, 3 a finger held on a place
  const stall = useSharedValue(0), quiet = useSharedValue(0);
  const restX = useSharedValue(home), restIdx = useSharedValue(focused);  // where the drop rests, for a touch that is cancelled
  const generation = useSharedValue(0);
  // ours. goingHome: the drop is on its way into the seat; leaving: it came out of the seat and is not off yet; coming: he went Home and the
  // drop has not reached the seat yet. The accent in the seat, the pen in it, her mark in it, the shape of a talk
  const goingHome = useSharedValue(0), leaving = useSharedValue(0), coming = useSharedValue(0), wetV = useSharedValue(0), coveredV = useSharedValue(0);
  // lies: how long a finger has lain on a name or on her seat; astray: how long the drop has stood elsewhere than where he is, with no finger on it
  const lies = useSharedValue(0), astray = useSharedValue(0);
  const sat = useSharedValue(seated ? 1 : 0), writes = useSharedValue(seat === 'write' ? 1 : 0), pen = useSharedValue(focused < 0 && seat === 'write' ? 1 : 0), penV = useSharedValue(0), mark = useSharedValue(focused < 0 && seat !== 'write' ? 1 : 0), markV = useSharedValue(0);
  const drawn = useSharedValue(talk ? 1 : 0), drawnV = useSharedValue(0), drawnTo = useSharedValue(talk ? 1 : 0);
  const written = useSharedValue(field ? 1 : 0), away = useSharedValue(aside ? 1 : 0), up = useSharedValue(lift), high = useSharedValue(field ? bar.fieldLine * (field.lines - 1) : 0), fade = useSharedValue(fades ? 1 : 0);

  const parts = talk && talk.ear === 'none' ? 3 : 4, small = parts * bar.part;
  const place = useCallback((k: number) => pillWidth / 2 - small / 2 + bar.part * (k + 0.5), [pillWidth, small]);   // the middle of part k of a talk
  const middle = place(parts === 4 ? 1 : 0) - plusX, middleX = useSharedValue(middle), smallW = useSharedValue(small);
  useEffect(() => { middleX.value = middle; smallW.value = small; }, [middle, small, middleX, smallW]);

  const generationJS = useRef(0), frameRef = useRef<{ setActive: (active: boolean) => void } | null>(null);
  const sleep = useCallback((seen: number) => { if (seen === generationJS.current) frameRef.current?.setActive(false); }, []);

  // no finger has the drop: it goes back to where he is
  const settle = useCallback(() => {
    'worklet';
    mode.value = 0; follow.value = 0; swellTarget.value = 0;
    chosenIdx.value = restIdx.value; target.value = restX.value;
    if (restIdx.value >= 0) { goingHome.value = 0; shownTarget.value = 1; } else if (shownTarget.value !== 0) goingHome.value = 1;
  }, [mode, follow, swellTarget, chosenIdx, restIdx, target, restX, goingHome, shownTarget]);

  const step = useCallback((info: { timeSincePreviousFrame: number | null }) => {
    'worklet';
    const dt = Math.min((info.timeSincePreviousFrame ?? 16.7) / 1000, 1 / 30), t = target.value;
    const lead = follow.value === 1 ? SPRINGS.follow : SPRINGS.circles[0];
    let r = springStep(x0.value, v0.value, t, lead[0], lead[1], dt, SUB);
    x0.value = r[0]; v0.value = r[1];
    r = springStep(x1.value, v1.value, t, SPRINGS.circles[1][0], SPRINGS.circles[1][1], dt, SUB);
    x1.value = r[0]; v1.value = r[1];
    r = springStep(x2.value, v2.value, t, SPRINGS.circles[2][0], SPRINGS.circles[2][1], dt, SUB);
    x2.value = r[0]; v2.value = r[1];

    const sw = swellTarget.value === 1 ? SPRINGS.swellIn : SPRINGS.swellOut;
    r = springStep(swell.value, swellV.value, swellTarget.value, sw[0], sw[1], dt, SUB);
    swell.value = r[0]; swellV.value = r[1];
    r = springStep(shown.value, shownV.value, shownTarget.value, SPRINGS.chosen[0], SPRINGS.chosen[1], dt, SUB);
    shown.value = r[0]; shownV.value = r[1];

    const cs = chosen.value.slice(), cv = chosenV.value.slice();
    let moving = false;
    for (let i = 0; i < cs.length; i++) {
      const to = i === chosenIdx.value ? 1 : 0, c = springStep(cs[i], cv[i], to, SPRINGS.chosen[0], SPRINGS.chosen[1], dt, SUB);
      cs[i] = c[0]; cv[i] = c[1];
      if (Math.abs(c[0] - to) > 0.001 || Math.abs(c[1]) > 0.01) moving = true;
    }
    chosen.value = cs; chosenV.value = cv;

    // the lead: stretched by its speed, swollen under a finger
    const s = stretchOf(v0.value, STRETCH_V, STRETCH_MAX), grow = 1 + SWELL * swell.value, w = LEAD * (1 + s) * grow, h = LEAD * (1 - SQUASH * s) * grow;
    leadW.value = w; leadH.value = h;
    const cap = leadCap(x0.value, w, h, x1.value);
    neck01.value = neckShape(cap.x, cap.r, x1.value, R1, FILLET.chain);
    neck12.value = neckShape(x1.value, R1, x2.value, R2, FILLET.chain);

    // the joint with the seat. At rest it lets go: where the names stand so close that the neck would hold by itself (a phone of 386 px and less), it pinches off then
    const rests = mode.value === 0 && restIdx.value >= 0 && goingHome.value === 0 && t === restX.value && swell.value < 0.005 && Math.abs(x0.value - t) + Math.abs(x1.value - t) + Math.abs(x2.value - t) < 0.5;
    if (rests && joined.value === 1) { joined.value = 0; pscaleV.value += bar.plusSnapKick; }
    // and at home there is no drop to be joined to: it has gone into the seat. Left joined, the seat was pulled to and fro over it for ever, and the loop never slept
    const none = shownTarget.value === 0 && goingHome.value === 0;
    if (none) joined.value = 0;
    const px = plusX + pull.value, pr = SEAT_R * pscale.value;
    const face = none ? null : facingCircle([leadCap(x0.value, w, h, px), { x: x1.value, r: R1 }, { x: x2.value, r: R2 }], px);
    let pullTo = 0, near = shownTarget.value;                             // near: how far the drop has reached the seat, 0 to 1
    if (face === null) {                                                  // the seat is inside the drop's span: its own shape carries it
      neckP.value = null;
      pullTo = joined.value === 1 ? pull.value : 0;
    } else {
      const gap = plusGap(px, pr, face), neck = neckShape(face.x, face.r, px, pr, plusFillet(gap, joined.value === 1, FILLET, REACH, OVERLAP));
      const j = stepPlusJoin(joined.value === 1, gap, neck, KICKS);
      joined.value = j.joined ? 1 : 0;
      if (j.kick !== 0) pscaleV.value += j.kick;
      neckP.value = neck;
      pullTo = j.joined ? PULL * Math.sign(face.x - px) : 0;
      if (!j.joined) near *= smooth(REACH, 0, gap);
    }
    r = springStep(pull.value, pullV.value, pullTo, SPRINGS.plusPull[0], SPRINGS.plusPull[1], dt, SUB);
    pull.value = r[0]; pullV.value = r[1];
    const ps = pscaleTarget.value < 1 ? SPRINGS.plusPress : SPRINGS.plusScale;
    r = springStep(pscale.value, pscaleV.value, pscaleTarget.value, ps[0], ps[1], dt, SUB);
    pscale.value = r[0]; pscaleV.value = r[1];

    if (mode.value === 1) {                                               // a drag whose end never came lets go
      stall.value += dt;
      if (stall.value > STALL_S) settle();
    }
    lies.value = mode.value === 3 || pscaleTarget.value < 1 ? lies.value + dt : 0;      // and so does a press
    if (lies.value > STALL_S) { lies.value = 0; pscaleTarget.value = 1; if (mode.value === 3) settle(); }
    astray.value = mode.value === 0 && (chosenIdx.value !== restIdx.value || target.value !== restX.value) ? astray.value + dt : 0;
    if (astray.value > ASTRAY_S) { astray.value = 0; settle(); }

    // ours: into the seat, and gone there; the accent in the seat; pen or mark; the shape of a talk
    if (goingHome.value === 1) {
      const off = Math.abs(x0.value - plusX) + Math.abs(x1.value - plusX) + Math.abs(x2.value - plusX);
      if (off < 6) swellTarget.value = SEAT_SWELL;
      if (off < 0.5 && Math.abs(swell.value - SEAT_SWELL) < 0.05) { shown.value = 0; shownTarget.value = 0; shownV.value = 0; goingHome.value = 0; }
    }
    if (near === 0) leaving.value = 0;
    if (near === 1) coming.value = 0;
    const here = restIdx.value < 0 && coming.value === 0 ? 1 : 0, wetTo = here === 1 ? 1 - sat.value : near, over = restIdx.value >= 0 && leaving.value === 0 ? near : 0;
    if (near > wet.value) { wet.value = near; wetV.value = 0; }           // the drop brings the accent with it; without the drop it drains
    if (over > covered.value) { covered.value = over; coveredV.value = 0; }
    r = springStep(wet.value, wetV.value, wetTo, wetTo > wet.value ? SPRINGS.wetIn[0] : SPRINGS.wetOut[0], wetTo > wet.value ? SPRINGS.wetIn[1] : SPRINGS.wetOut[1], dt, SUB);
    wet.value = r[0]; wetV.value = r[1];
    r = springStep(covered.value, coveredV.value, over, SPRINGS.wetOut[0], SPRINGS.wetOut[1], dt, SUB);
    covered.value = r[0]; coveredV.value = r[1];
    const penTo = here * writes.value, markTo = here * (1 - writes.value);
    r = springStep(pen.value, penV.value, penTo, SPRINGS.wetIn[0], SPRINGS.wetIn[1], dt, SUB);
    pen.value = r[0]; penV.value = r[1];
    r = springStep(mark.value, markV.value, markTo, SPRINGS.wetIn[0], SPRINGS.wetIn[1], dt, SUB);
    mark.value = r[0]; markV.value = r[1];
    r = springStep(drawn.value, drawnV.value, drawnTo.value, bar.talk[0], bar.talk[1], dt, SUB);
    drawn.value = r[0]; drawnV.value = r[1];
    seatX.value = pull.value + middleX.value * drawn.value; seatScale.value = pscale.value;

    const still =
      mode.value === 0 && lies.value === 0 && astray.value === 0 && !moving && goingHome.value === 0 &&
      Math.abs(v0.value) + Math.abs(v1.value) + Math.abs(v2.value) < 0.3 &&
      Math.abs(x0.value - t) + Math.abs(x1.value - t) + Math.abs(x2.value - t) < 0.15 &&
      Math.abs(swell.value - swellTarget.value) < 0.001 && Math.abs(shown.value - shownTarget.value) < 0.001 &&
      Math.abs(pull.value - pullTo) < 0.01 && Math.abs(pullV.value) < 0.05 && Math.abs(pscale.value - pscaleTarget.value) < 0.001 && Math.abs(pscaleV.value) < 0.01 &&
      Math.abs(wet.value - wetTo) + Math.abs(covered.value - over) + Math.abs(pen.value - penTo) + Math.abs(mark.value - markTo) + Math.abs(drawn.value - drawnTo.value) < 0.001;
    quiet.value = still ? quiet.value + 1 : 0;
    if (quiet.value === QUIET_FRAMES) runOnJS(sleep)(generation.value);
  }, [plusX, sleep, settle]);
  const frame = useFrameCallback(step, false);
  frameRef.current = frame;
  const wake = useCallback(() => { generationJS.current += 1; generation.value = generationJS.current; quiet.value = 0; frame.setActive(true); }, [frame, quiet, generation]);

  // the drop leaves the seat: it starts there, as large as the seat, and joined to it
  const fromSeat = useCallback(() => {
    'worklet';
    if (goingHome.value === 1) { goingHome.value = 0; swellTarget.value = 0; }      // it was nearly there, and as large as the seat already
    if (shown.value !== 0 || shownTarget.value !== 0) return;
    x0.value = plusX; x1.value = plusX; x2.value = plusX; v0.value = 0; v1.value = 0; v2.value = 0;
    swell.value = SEAT_SWELL; swellV.value = 0; swellTarget.value = 0; shown.value = 1; shownV.value = 0; joined.value = 1; leaving.value = 1;
  }, [plusX]);

  // the drop follows where he is, however he came there. A drag brings it there itself, at its end
  const stands = useCallback((idx: number, x: number, left: boolean) => {
    'worklet';
    restIdx.value = idx; restX.value = x;
    if (mode.value === 1) return;
    target.value = x; chosenIdx.value = idx;
    if (idx < 0) { if (shownTarget.value !== 0) { goingHome.value = 1; if (left) coming.value = 1; } return; }
    coming.value = 0;
    fromSeat();
    shownTarget.value = 1;
  }, [fromSeat, mode, restIdx, restX, target, chosenIdx, shownTarget, goingHome, coming]);
  const wasAt = useRef<number | null>(null);
  useEffect(() => {
    const was = wasAt.current; wasAt.current = focused;
    if (was === null) return;                                               // it was made there
    runOnUI(stands)(focused, home, was >= 0);
    wake();
  }, [home, focused, wake, stands]);
  const talking = talk !== null, writing = field !== null, more = field ? bar.fieldLine * (field.lines - 1) : 0;
  useEffect(() => { drawnTo.value = talking && !writing ? 1 : 0; writes.value = seat === 'write' ? 1 : 0; sat.value = seated ? 1 : 0; wake(); }, [talking, writing, seat, seated, wake, drawnTo, writes, sat, middle]);
  // stepping aside, the writing line and the lift are no part of the drop: plain springs of their own
  useEffect(() => {
    const to = (n: number) => (still ? withTiming(n, { duration: page.stillMs }) : withSpring(n, { mass: 1, stiffness: bar.talk[0], damping: bar.talk[1] }));
    written.value = withTiming(writing ? 1 : 0, { duration: 160 }); away.value = to(aside ? 1 : 0); up.value = to(lift); high.value = to(more); fade.value = withTiming(fades ? 1 : 0, { duration: page.comesMs });
  }, [writing, aside, lift, more, fades, still, written, away, up, high, fade]);

  const live = useRef({ centres, onPlace, onHome });
  live.current = { centres, onPlace, onHome };
  const select = useCallback((slot: number) => live.current.onPlace(PLACES[TABS.indexOf(slot)].id), []), pour = useCallback(() => live.current.onHome(), []);

  // a finger on a place: the drop comes under it and swells. The press chooses; one that does not complete settles back
  const pressing = useRef<{ slot: number; chose: boolean } | null>(null), finger = useMemo(makeFinger, []);   // finger: a touch that became a drag chooses nothing (a phone cancels that press itself, a mouse does not), nor does one that was a hold
  const { begins } = finger, drags = useCallback(() => { finger.drags(); pressing.current = null; wake(); }, [finger, wake]);
  useEffect(begins, [talking, begins]);
  const comes = useCallback((slot: number, x: number) => {
    'worklet';
    if (mode.value === 1) return;                                           // the finger that drags has the drop already
    fromSeat();
    mode.value = 3; target.value = x; chosenIdx.value = slot; swellTarget.value = 1; shownTarget.value = 1;
  }, [fromSeat, mode, target, chosenIdx, swellTarget, shownTarget]);
  const leaves = useCallback(() => { 'worklet'; if (mode.value === 3) { mode.value = 0; swellTarget.value = 0; } }, [mode, swellTarget]);
  const chose = useCallback((none: boolean) => { 'worklet'; if (none && mode.value !== 1) settle(); }, [mode, settle]);
  const onTabPressIn = useCallback((slot: number) => { pressing.current = { slot, chose: false }; runOnUI(comes)(slot, live.current.centres[slot]); wake(); }, [comes, wake]);
  const onTabPressOut = useCallback((slot: number) => {
    const held = pressing.current;
    runOnUI(leaves)(); wake();
    setTimeout(() => { if (held?.slot !== slot || pressing.current !== held) return; pressing.current = null; runOnUI(chose)(!held.chose); wake(); }, 0);
  }, [leaves, chose, wake]);
  const onTab = useCallback((slot: number) => { if (pressing.current?.slot === slot) pressing.current.chose = true; select(slot); }, [select]);
  const squeeze = useCallback((on: boolean) => { pscaleTarget.value = on ? bar.plusPressed : 1; wake(); }, [pscaleTarget, wake]);
  // what he touches may go away under his finger: the four names, when in an open talk a touch on one brings the talk's signs back; her seat, when his line opens. React Native then never says that the
  // finger left (Pressability.js, reset), and the drop stayed swollen and tied to her seat, and her seat small, until he touched them again
  const gone = useCallback((seat: boolean) => { 'worklet'; if (mode.value !== 0) settle(); if (seat) pscaleTarget.value = 1; }, [mode, settle, pscaleTarget]);
  useEffect(() => { if (!talking && !writing) return; pressing.current = null; runOnUI(gone)(writing); wake(); }, [talking, writing, gone, wake]);

  const pan = useMemo(() => {
    const first = tabCentres[0], last = tabCentres[tabCentres.length - 1];
    const nearestTab = (x: number) => { 'worklet'; let best = 0; for (let i = 1; i < tabCentres.length; i++) if (Math.abs(tabCentres[i] - x) < Math.abs(tabCentres[best] - x)) best = i; return best; };
    const clampX = (x: number) => { 'worklet'; return Math.min(last, Math.max(first, x)); };
    return Gesture.Pan()
      .hitSlop({ top: 0 })                                                // a drag begins on the pill alone: End stands over it, and a thumb that slipped there opened a place while she listened on
      .enabled(!talking && !writing)
      .activeOffsetX([-SLOP, SLOP])
      .failOffsetY([-DRAG_FAIL_Y, DRAG_FAIL_Y])
      .onBegin(() => { runOnJS(begins)(); })
      .onStart((e) => {
        fromSeat();
        mode.value = 1; follow.value = 1; stall.value = 0; swellTarget.value = 1; shownTarget.value = 1; pscaleTarget.value = 1;
        target.value = clampX(e.x); chosenIdx.value = TABS[nearestTab(target.value)];
        runOnJS(drags)();
      })
      .onUpdate((e) => {
        if (mode.value !== 1) return;
        stall.value = 0; target.value = clampX(e.x); chosenIdx.value = TABS[nearestTab(target.value)];
      })
      .onEnd((_e, success) => {
        if (mode.value !== 1) return;
        if (!success) { settle(); return; }
        mode.value = 0; follow.value = 0; swellTarget.value = 0;
        if (Math.abs(target.value - plusX) < pillWidth / SLOTS / 2) {      // ours: let go on her seat, the drop is poured back into her
          target.value = plusX; chosenIdx.value = -1; goingHome.value = 1;
          if (restIdx.value >= 0) { coming.value = 1; runOnJS(pour)(); }
          return;
        }
        const n = nearestTab(target.value);
        target.value = tabCentres[n]; chosenIdx.value = TABS[n];
        runOnJS(select)(TABS[n]);
      })
      .onFinalize(() => { if (mode.value === 1) settle(); });
  }, [tabCentres, talking, writing, plusX, pillWidth, mode, stall, swellTarget, target, chosenIdx, shownTarget, pscaleTarget, follow, goingHome, coming, restIdx, begins, drags, select, pour, settle, fromSeat]);

  // the pieces: each only reads what the loop wrote
  const hit = useSharedValue(0), hitAt = useSharedValue(-1), { icons, labels } = useChosenStyles(chosen, hit, hitAt, look.press);
  useEffect(() => { if (!answers) return; hitAt.value = slotOf(answers.id); hit.value = withSequence(withTiming(1, { duration: fly.downMs }), withTiming(0, { duration: fly.upMs })); }, [answers, hit, hitAt]);
  const leadStyle = useAnimatedStyle(() => ({ opacity: shown.value, width: leadW.value, height: leadH.value, borderRadius: leadH.value / 2, transform: [{ translateX: x0.value - leadW.value / 2 }, { translateY: MID - leadH.value / 2 }] }));
  const leadInner = useAnimatedStyle(() => ({ transform: [{ translateX: -(x0.value - leadW.value / 2) }, { translateY: -(MID - leadH.value / 2) }] }));
  const midStyle = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x1.value - R1 }, { translateY: MID - R1 }] })), midInner = useAnimatedStyle(() => ({ transform: [{ translateX: -(x1.value - R1) }, { translateY: -(MID - R1) }] }));
  const tailStyle = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x2.value - R2 }, { translateY: MID - R2 }] })), tailInner = useAnimatedStyle(() => ({ transform: [{ translateX: -(x2.value - R2) }, { translateY: -(MID - R2) }] }));
  const necks = [useNeckStyles(neck01, shown), useNeckStyles(neck12, shown), useNeckStyles(neckP, shown)];
  const seatStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, wet.value)) * (1 - written.value), transform: [{ translateX: pull.value + middleX.value * drawn.value }, { scale: pscale.value }] }));
  const penStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, pen.value)) })), markStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, mark.value, covered.value)) }));
  const pillStyle = useAnimatedStyle(() => { const wide = pillWidth + (smallW.value - pillWidth) * drawn.value; return { width: wide, left: (pillWidth - wide) / 2, top: -high.value, height: bar.height + high.value }; });
  const stillStyle = useAnimatedStyle(() => { const wide = pillWidth + (smallW.value - pillWidth) * drawn.value; return { left: (wide - pillWidth) / 2 }; });   // what stands in the pill stays where it is while the pill draws together
  const namesStyle = useAnimatedStyle(() => ({ opacity: (1 - smooth(0, 0.6, drawn.value)) * (1 - written.value) }));
  const rides = useAnimatedStyle(() => ({ transform: [{ translateY: away.value * (bottom + bar.height + bar.outOfSight) - up.value }] }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value })), fieldStyle = useAnimatedStyle(() => ({ opacity: written.value }));
  const signsStyle = useAnimatedStyle(() => ({ opacity: smooth(0.45, 1, drawn.value) })), endStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -high.value }] }));

  const row = (inked: boolean) => (
    <View style={[styles.row, { width: pillWidth }]}>
      {PLACES.map((p, i) => (
        <View key={p.id} style={[styles.column, { left: centres[TABS[i]] - bar.column / 2 }, !inked && closed.includes(p.id) ? { opacity: bar.closedAlpha } : null]}>
          <Animated.View style={[styles.icon, icons[i]]}><PlaceSign id={p.id} size={bar.icon} colour={inked ? look.ink : look.rest} filled={inked} />{!inked && signals.includes(p.id) && p.id !== at ? <View style={[styles.signal, { backgroundColor: look.signal }]} /> : null}</Animated.View>
          <Animated.Text numberOfLines={1} allowFontScaling={false} style={[styles.label, { color: inked ? look.ink : look.rest, fontFamily: look.letters }, labels[i]]}>{p.name}</Animated.Text>
        </View>
      ))}
    </View>
  );
  const layer = (style: object, children: ReactNode) => <Animated.View style={[styles.layer, { width: pillWidth }, style]}>{children}</Animated.View>;
  const drop = (own: object | null, style: object, inner: object) => <Animated.View style={[styles.clip, own, { backgroundColor: look.bubble }, style]}>{layer(inner, row(true))}</Animated.View>;
  const sign = (k: number, node: ReactNode) => <View key={k} style={{ position: 'absolute', left: place(k) - bar.sign / 2, top: MID - bar.sign / 2 }}>{node}</View>;
  type Act = Acts & { accessibilityRole: 'tab' | 'button'; accessibilityState?: { selected: boolean }; 'aria-valuetext'?: string };
  const touch = (key: string, x: number, wide: number, label: string, { does, holds, onPressIn, onPressOut, ...act }: Act, over?: { top: number; height: number }) => (
    <Pressable key={key} accessibilityLabel={label} testID={`bar-${key}`} style={[styles.touch, { left: x - wide / 2, width: wide }, over]} delayLongPress={bar.holdMs} {...AT_ONCE} {...act}
      accessibilityActions={holds ? [{ name: 'longpress', label: WORDS.light.rest }] : undefined} onAccessibilityAction={holds} {...finger.on({ does, holds, onPressIn, onPressOut })} />
  );
  const three = parts === 3 ? 1 : 0;

  return (
    <Animated.View pointerEvents={aside ? 'none' : 'box-none'} style={[styles.root, { height: bottom + bar.height }, rides]}>
      <Animated.View pointerEvents="none" style={[styles.fade, { top: -bar.breathing, bottom: -lift, backgroundImage: `linear-gradient(to bottom, ${thin(look.foot, 0)} 0px, ${look.foot} ${bar.breathing + bar.height / 2}px)` } as ViewStyle, fadeStyle]} />
      <GestureDetector gesture={pan}>
        <View pointerEvents="box-none" style={{ position: 'absolute', left: bar.sideInset, bottom, width: pillWidth, height: bar.height }}>
          <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.pill, { backgroundColor: look.ground }, look.shadow ? ({ boxShadow: look.shadow } as ViewStyle) : null, pillStyle]}>
            <View style={styles.inside}>
              <Animated.View style={[styles.layer, { width: pillWidth }, stillStyle]}>
                <Animated.View style={[styles.layer, { width: pillWidth }, namesStyle]}>
                  {row(false)}
                  {necks.map((n, i) => (
                    <Animated.View key={i} style={[styles.clip, { backgroundColor: look.bubble }, n.holder]}>
                      {layer(n.inner, row(true))}
                      {([[n.top, n.topInner], [n.bottom, n.bottomInner]] as const).map(([cut, inner], k) => (
                        <Animated.View key={k} style={[styles.clip, cut]}><Animated.View style={[styles.layer, { width: pillWidth, backgroundColor: look.ground }, inner]}>{row(false)}</Animated.View></Animated.View>
                      ))}
                    </Animated.View>
                  ))}
                  {drop(styles.tail, tailStyle, tailInner)}
                  {drop(styles.middle, midStyle, midInner)}
                  {drop(null, leadStyle, leadInner)}
                </Animated.View>
                <Animated.View style={[styles.layer, { width: pillWidth }, signsStyle]}>
                  {talk ? [
                    talk.ear === 'none' ? null : sign(0, <EarSign size={bar.sign} colour={talk.ear === 'shut' ? look.strong : look.rest} shut={talk.ear === 'shut'} />),
                    sign(2 - three, <PenSign size={bar.sign + 2} colour={look.rest} />),
                    sign(3 - three, <EndSign size={bar.sign} colour={look.rest} />),
                  ] : null}
                </Animated.View>
                <Animated.View style={[styles.seat, { left: plusX - SEAT_R, backgroundColor: look.bubble }, seatStyle]}>
                  <Animated.View style={[styles.glyph, penStyle]}><PenSign size={bar.plusGlyph} colour={look.ink} /></Animated.View>
                  <Animated.View style={[styles.glyph, markStyle]}><Mark size={bar.plusGlyph - 4} colour={look.ink} /></Animated.View>
                </Animated.View>
              </Animated.View>
            </View>
            <View style={[styles.rim, { borderColor: look.rim }, look.edge ? { borderTopColor: look.edge } : null]} />
          </Animated.View>
          {field ? <Animated.View style={[styles.field, { height: bar.height + more }, fieldStyle]}>{field.node}</Animated.View> : null}
          {field || talk ? null : PLACES.map((p, i) => touch(p.id, centres[TABS[i]], bar.touch, p.name, { accessibilityRole: 'tab', accessibilityState: { selected: at === p.id }, onPressIn: () => onTabPressIn(TABS[i]), onPressOut: () => onTabPressOut(TABS[i]), does: () => onTab(TABS[i]) }))}
          {field ? null : touch('seat', plusX + (talk ? middle : 0), talk ? bar.part : bar.touch, called, { accessibilityRole: 'button', 'aria-valuetext': says, onPressIn: () => squeeze(true), onPressOut: () => squeeze(false), does: onSeat, holds: talk ? undefined : onHold })}
          {ends && !talk ? <>
            <Animated.View pointerEvents="none" style={[styles.end, { left: pillWidth - bar.end.size }, endStyle]}><Animated.View style={[styles.ends, { backgroundColor: look.ground, borderColor: look.rim }, look.shadow ? ({ boxShadow: look.shadow } as ViewStyle) : null, appear(page.comesMs)]}><EndSign size={bar.end.sign} colour={look.rest} /></Animated.View></Animated.View>
            {touch('end', pillWidth - bar.end.size / 2, bar.end.size, WORDS.talk.end, { accessibilityRole: 'button', does: onEnd }, { top: END_Y - more, height: bar.end.size })}
          </> : null}
          {talk && !field ? [
            talk.ear === 'none' ? null : touch('ear', place(0), bar.part, talk.ear === 'shut' ? WORDS.talk.earShut : WORDS.talk.ear, { accessibilityRole: 'button', does: () => onEar?.() }),
            touch('pen', place(2 - three), bar.part, WORDS.talk.write, { accessibilityRole: 'button', does: onPen }),
            touch('end', place(3 - three), bar.part, WORDS.talk.end, { accessibilityRole: 'button', does: onEnd }),
          ] : null}
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  fade: { position: 'absolute', left: 0, right: 0 },
  field: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  signal: { position: 'absolute', left: bar.icon / 2 + bar.signalAt[0] - bar.signal / 2, top: bar.icon / 2 + bar.signalAt[1] - bar.signal / 2, width: bar.signal, height: bar.signal, borderRadius: bar.signal / 2 },
  pill: { position: 'absolute', borderRadius: bar.radius },
  inside: { ...StyleSheet.absoluteFill as object, borderRadius: bar.radius, overflow: 'hidden' },
  rim: { ...StyleSheet.absoluteFill as object, borderRadius: bar.radius, borderWidth: 1 },
  clip: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },                 // a drop, a connector or a cut-out: it clips what it carries
  layer: { position: 'absolute', left: 0, top: 0, height: bar.height },                // a copy of the row or the ground, laid at the pill's own origin
  row: { position: 'absolute', left: 0, top: 0, height: bar.height },
  column: { position: 'absolute', top: 0, width: bar.column, height: bar.column, alignItems: 'center', paddingTop: COLUMN_TOP },
  icon: { width: bar.icon, height: bar.icon, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: bar.labelGap, width: bar.column, textAlign: 'center', fontSize: bar.labelSize, lineHeight: bar.labelLine, fontWeight: bar.labelWeight, letterSpacing: bar.labelTracking },
  middle: { width: MIDDLE, height: MIDDLE, borderRadius: R1 },
  tail: { width: TAIL, height: TAIL, borderRadius: R2 },
  seat: { position: 'absolute', top: MID - SEAT_R, width: bar.plus, height: bar.plus, borderRadius: SEAT_R },
  glyph: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  touch: { position: 'absolute', top: 0, height: bar.height },
  end: { position: 'absolute', top: END_Y },
  ends: { width: bar.end.size, height: bar.end.size, borderRadius: bar.end.size / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
