// Home: her name, her light (the root draws it), her sentence, and at most two answers. Nothing else. What a pull opens is the root's too.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { name, page, press, sheet, talked } from '../../look/measures.ts';
import { HOME, MIND, NAMED, WORDS } from '../../look/words.ts';
import { Looks } from '../behind/Looks.tsx';
import { handlesOf } from '../handles.ts';
import { useHour } from '../hour.ts';
import { useGlass, useHer } from '../here.ts';
import { Button, Press, T, useLook } from '../look.tsx';
import { appear } from '../move.ts';
import { Words } from '../Words.tsx';
import { says, sentences } from './exchange.ts';
import { Says } from './Says.tsx';
import { homeIs, homeSays } from './says.ts';

const fades = (ms: number) => ({ transitionProperty: 'opacity', transitionDuration: ms }) as const;

export function Home() {
  const { her, now, exchange } = useHer(), g = useGlass(), { size, lay, writing, need } = g, { still, c } = useLook(), at = useHour(now.reminds.map((r) => r.at)), talks = says(exchange);
  const said = useMemo(() => homeSays(now, at), [now, at]);                // the same one until something is new: a new one at every drawing would draw Home again without end
  const aside = writing || now.ask !== null;                               // her light is small and stands where her name does
  const busy = now.open || !g.landed || talks, quiet = busy || !said, round = useRef(0), was = useRef(quiet);
  if (was.current && !quiet) round.current += 1;                           // when her sentence comes back it arrives anew
  was.current = quiet;
  const [kept, setKept] = useState(said);                                  // while it fades it still says what it said
  useEffect(() => { if (!quiet) setKept(said); }, [quiet, said]);
  const shows = quiet ? kept : said, before = handlesOf(shows?.text ?? '').length;
  const mind = now.holds.minds?.find((m) => m.stands === 'in' && m.name), wakes = now.holds.minds?.find((m) => m.stands === 'wakes');
  const key = `${round.current} ${shows?.text}`, [arrived, setArrived] = useState(''), read = !quiet && g.over === null && arrived === key && shows?.text === now.late;
  useEffect(() => { if (read) her.saw(); }, [read, now, her]);                // her late answer stands here whole, and nothing lies over it
  const [high, setHigh] = useState(0), needs = quiet || writing ? 0 : high, top = Math.min(size.under, writing ? size.under : size.height - size.above - high);   // too much for the screen: her light gives way, and where that is not enough, her words stand higher
  useEffect(() => { need(needs); }, [needs, need]);
  useEffect(() => () => need(0), [need]);
  const opens = (n: number) => { const id = shows?.opens?.[n]; if (id) g.open(id); else if (shows?.door) lay('door'); else if (shows?.phone) g.phone.settings(); };   // her own words lead to her thing first; what is no thing of hers is the note, and that leads to her door or to the iPhone's Settings
  return (
    // collapsable: an iPhone leaves out a view that draws nothing, and a pull that began on the empty ground of Home then reached nobody (seen on Jan 2; a browser keeps it)
    <View collapsable={false} style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents={aside ? 'none' : 'box-none'} accessibilityElementsHidden={aside} importantForAccessibility={aside ? 'no-hide-descendants' : 'auto'} style={[styles.name, { top: size.top + 8 - 11, left: size.width / 2 - 110, opacity: aside ? 0 : 1 }, fades(page.quickMs)]}>
        <Press testID="name" label={WORDS.name} value={homeIs(now)} onPress={() => lay(now.holds.minds?.length ? 'names' : 'about')} style={styles.nameTouch}><View style={styles.opens}><T as="name" numberOfLines={1}>{her.name}{wakes ? ` · ${wakes.name} ${MIND.wakes}` : mind ? <> × <T as="name" colour="ink">{mind.name}</T></> : null}</T>
          <View style={styles.sign}><Svg width={name.sign} height={name.sign} viewBox="0 0 12 12"><Path d="M2.5 4.4L6 7.9L9.5 4.4" stroke={c.sub} strokeWidth={name.line} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></View></View></Press>
      </Animated.View>
      {now.hark?.on && !now.hark.rests && !g.caption ? <Animated.View pointerEvents="none" style={[styles.middle, { top: size.top + 34, opacity: aside || busy ? 0 : 1 }, fades(page.quickMs)]}><T as="caption" testID="hears">{NAMED.home(her.name)}</T></Animated.View> : null}
      {g.caption ? <Animated.View key={g.caption} pointerEvents="none" style={[styles.middle, { top: size.top + 34 }, appear(300)]}><T as="caption">{g.caption}</T></Animated.View> : null}
      <Animated.View pointerEvents={quiet ? 'none' : 'box-none'} accessibilityElementsHidden={quiet} importantForAccessibility={quiet ? 'no-hide-descendants' : 'auto'} style={[styles.middle, { top: 0, transform: [{ translateY: top }], opacity: quiet ? 0 : 1, transitionProperty: ['opacity', 'transform'], transitionDuration: [talked.hidesMs, still ? 0 : 420] } as ViewStyle]}>
        {shows ? (
          <View key={key} pointerEvents="box-none" style={styles.inner} onLayout={(e) => { if (!writing) setHigh(e.nativeEvent.layout.height); }}>
            <Says testID={shows.text === now.note ? 'note' : 'says'} live={false} lines={shows.text.length > talked.one ? sentences(shows.text) : [shows.text]} free={shows.free} whole={shows.text} colour={shows.quiet ? 'sub' : undefined} onArrived={() => setArrived(key)} onHandle={opens} onRest={shows.text === now.note ? undefined : g.earlier} />
            {shows.more ? <Animated.View pointerEvents={writing ? 'none' : 'box-none'} style={[{ marginTop: page.gap, opacity: writing && shows.more !== now.note ? 0 : 1 }, fades(page.quickMs)]}><Words testID={shows.more === now.note ? 'note' : 'more'} as="more" text={shows.more} max={page.more} onHandle={(n) => opens(before + n)} /></Animated.View> : null}
            <Animated.View pointerEvents={writing ? 'none' : 'box-none'} style={[styles.inner, { opacity: writing ? 0 : 1 }, fades(page.quickMs)]}>
              {shows.next ? <Press testID="next" small label={`${HOME.next}: ${shows.next.hour}. ${shows.next.says}`} onPress={() => g.go('think')} style={{ marginTop: page.gap, maxWidth: page.more }}><T as="quiet" numberOfLines={2} style={styles.next}><T as="quiet" colour="ink">{shows.next.hour}</T>{`  ${shows.next.says}`}</T></Press> : null}
              {shows.looks ? <View style={{ marginTop: page.buttons, width: size.width - 2 * sheet.side }}><Looks /></View> : null}
              {shows.answers?.length ? (
                <Animated.View style={[styles.answers, { marginTop: page.buttons }, appear(page.comesMs, talked.answersMs)]}>
                  {shows.answers.slice(0, 2).map((a, i) => <Button key={a.id} testID={`answer-${a.id}`} words={a.words} second={i > 0} onPress={() => { if (a.opens) g.open(a.opens); else her.act({ on: 'home', does: a.id }); }} />)}
                </Animated.View>
              ) : null}
            </Animated.View>
          </View>
        ) : null}
      </Animated.View>
      {now.fresh && now.door === 'kept' ? <Animated.View pointerEvents="none" style={[styles.middle, { bottom: size.above - page.talk + page.gap, opacity: busy || writing || now.away || !now.can.includes('talk') ? 0 : 1 }, fades(page.comesMs)]}><T as="caption">{g.phone.hears ? HOME.hintNamed : HOME.hint}</T></Animated.View> : null}
    </View>
  );
}
const styles = StyleSheet.create({
  name: { position: 'absolute', width: 220, height: 44 },
  nameTouch: { width: 220, height: 44, alignItems: 'center', justifyContent: 'center' },
  opens: { flexDirection: 'row', alignItems: 'center' }, sign: { position: 'absolute', right: -(name.sign + name.gap), top: '50%', marginTop: name.drop - name.sign / 2 },      // beside her name, which keeps the middle
  middle: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  inner: { alignItems: 'center' },
  answers: { flexDirection: 'row', gap: press.gap }, next: { textAlign: 'center' },
});
