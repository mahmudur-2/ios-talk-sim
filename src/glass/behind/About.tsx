// The page about her: a sheet to the full height, her small light at its top. How she looks, three sentences of hers that open, and at its foot
// one line that says how home is; that line is the way to her door. It fills the whole screen, so the way out stands at its top right corner, for who does not know that a pull or her light leads back too.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { door as doorSize, looks, page, sheet, shut } from '../../look/measures.ts';
import { ABOUT, WORDS } from '../../look/words.ts';
import { lost } from '../her.ts';
import { GlassHere, useFoot, useGlass, useHer } from '../here.ts';
import type { Glass } from '../here.ts';
import { homeIs } from '../home/says.ts';
import { Press, T, useLook } from '../look.tsx';
import { Sheet } from '../Sheet.tsx';
import { Chapters, useChapters } from './Chapters.tsx';
import { Door } from './Door.tsx';
import { Looks } from './Looks.tsx';
import { Named } from './Named.tsx';

export function About() {
  const { c } = useLook(), { her, now } = useHer(), glass = useGlass(), answers = now.home === 'open', waits = !!now.draft.trim(), about = now.holds.about ?? [], by = useChapters(), foot = useFoot();
  const was = useRef(glass.over); if (glass.over !== null) was.current = glass.over;
  const door = was.current === 'about-door', [laid, setLaid] = useState(door);                 // her door lies over this page; when all of it goes at once, this page does not come back for it
  useEffect(() => { if (door) { setLaid(true); return; } const x = setTimeout(() => setLaid(false), doorSize.foldsMs); return () => clearTimeout(x); }, [door]);
  const above: Glass = useMemo(() => ({ ...glass, over: door ? glass.over : null }), [glass, door]);
  const steps = { opacity: door ? 0 : 1, transitionProperty: 'opacity', transitionDuration: door ? page.quickMs : page.comesMs } as const;
  return (
    <>
      <Sheet from={0} bare under={door} testID="about" turn={by.open} onPast={(edge) => { if (edge !== 'start') return; if (by.open) by.turn(null); else glass.lay(null); }} head={<View style={{ height: page.earlier - sheet.pad }}>{door ? null : <Shut onPress={() => glass.lay(null)} />}</View>} foot={
        <Animated.View style={[{ alignItems: 'flex-start' }, steps]}>
          <Press testID="about-door" label={ABOUT.door} small onPress={() => { if (now.open) her.end(); glass.lay('about-door'); }} style={{ flexDirection: 'row', alignItems: 'center', gap: looks.dotGap }}>
            <View style={{ width: looks.dot, height: looks.dot, borderRadius: looks.dot / 2, backgroundColor: answers ? c.ok : c.sub }} />
            <T as="caption">{lost(now) ? homeIs(now) : `${homeIs(now)} ${waits ? ABOUT.waitsOne : ABOUT.waitsNone}`}</T>
          </Press>
        </Animated.View>
      }>
        <Animated.View style={steps}><Chapters all={about} by={by} high={glass.size.height - page.earlier - looks.foot - (foot - sheet.foot)}><Looks /><Named /></Chapters></Animated.View>
      </Sheet>
      {laid ? <GlassHere.Provider value={above}><Door /></GlassHere.Provider> : null}
    </>
  );
}

function Shut({ onPress }: { onPress: () => void }) {
  const { c } = useLook(), { size } = useGlass();
  return (
    <Press testID="about-close" label={WORDS.close} onPress={onPress} box={[styles.shutAt, { top: size.top - sheet.pad }]} style={styles.shut}>
      <View style={[styles.round, { backgroundColor: c.soft }]}><Svg width={shut.sign} height={shut.sign} viewBox="0 0 12 12"><Path d="M2 2L10 10M10 2L2 10" stroke={c.sub} strokeWidth={shut.line} strokeLinecap="round" /></Svg></View>
    </Press>
  );
}
const styles = StyleSheet.create({
  shutAt: { position: 'absolute', right: (shut.round - shut.area) / 2 }, shut: { width: shut.area, height: shut.area, alignItems: 'center', justifyContent: 'center' },
  round: { width: shut.round, height: shut.round, borderRadius: shut.round / 2, alignItems: 'center', justifyContent: 'center' },
});
