// The page about her: a sheet to the full height, her small light at its top. How she looks, three sentences of hers that open, and at its foot
// one line that says how home is; that line is the way to her door.
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { door as doorSize, looks, page, sheet } from '../../look/measures.ts';
import { ABOUT } from '../../look/words.ts';
import { GlassHere, useGlass, useHer } from '../here.ts';
import type { Glass } from '../here.ts';
import { Press, T, useLook } from '../look.tsx';
import { Sheet } from '../Sheet.tsx';
import { Chapters, useChapters } from './Chapters.tsx';
import { Door } from './Door.tsx';
import { Looks } from './Looks.tsx';

export function About() {
  const { c } = useLook(), { now } = useHer(), glass = useGlass(), answers = now.home === 'open', waits = !!now.draft.trim(), about = now.holds.about ?? [], by = useChapters();
  const [door, setDoor] = useState(now.door === 'none' || now.door === 'unread'), [laid, setLaid] = useState(door);   // he came to give her his address: it opens there
  useEffect(() => { if (door) { setLaid(true); return; } const x = setTimeout(() => setLaid(false), doorSize.foldsMs); return () => clearTimeout(x); }, [door]);
  const above: Glass = useMemo(() => ({ ...glass, over: door ? 'about' : null, lay: () => setDoor(false) }), [glass, door]);                  // for the sheet over it, this page is what lies below
  const steps = { opacity: door ? 0 : 1, transitionProperty: 'opacity', transitionDuration: door ? page.quickMs : page.comesMs } as const, touch = door ? 'none' : 'auto';
  return (
    <>
      <Sheet from={0} bare testID="about" turn={by.open} onPast={(edge) => { if (edge === 'start' && by.open) by.turn(null); }} head={<View style={{ height: page.earlier - sheet.pad }} />} foot={
        <Animated.View pointerEvents={touch} style={[{ alignItems: 'flex-start' }, steps]}>
          <Press testID="about-door" label={ABOUT.door} small onPress={() => setDoor(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: looks.dotGap }}>
            <View style={{ width: looks.dot, height: looks.dot, borderRadius: looks.dot / 2, backgroundColor: answers ? c.ok : c.sub }} />
            <T as="caption">{`${answers ? ABOUT.answers : ABOUT.silent} ${waits ? ABOUT.waitsOne : ABOUT.waitsNone}`}</T>
          </Press>
        </Animated.View>
      }>
        <Animated.View pointerEvents={touch} style={steps}><Chapters all={about} by={by} high={glass.size.height - page.earlier - looks.foot}><Looks /></Chapters></Animated.View>
      </Sheet>
      {laid ? <GlassHere.Provider value={above}><Door /></GlassHere.Provider> : null}
    </>
  );
}
