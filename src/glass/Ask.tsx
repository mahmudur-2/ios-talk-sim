// A thing of hers that may not happen without his yes (her `ask`, jobs/approval.ts): a card right above the bar, on every page and over every sheet, so that the talk's
// signs and End stay in reach under it. Its two sentences are hers, letter for letter; he slides, or says "Not now". Where his microphone hears her loudspeaker no spoken
// yes counts, and this is his only one: so it is as wide as the screen and made for a thumb, and she steps aside for it (Glass.tsx). It goes by itself when it is answered
// in another way. While he writes it waits: his line needs the room, and it is back when the line is gone.
import { useEffect, useRef, useState } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { asks, bar, page, sheet } from '../look/measures.ts';
import { ASK, WORDS } from '../look/words.ts';
import { useGlass, useHer } from './here.ts';
import { Press, T, useLook } from './look.tsx';
import { rise } from './move.ts';
import { Scroll } from './Scroll.tsx';
import { Slide } from './Slide.tsx';

export function Ask({ on, foot, onHigh }: { on: boolean; foot: number; onHigh: (px: number) => void }) {
  const { her, now } = useHer(), { phone } = useGlass(), l = useLook(), last = useRef(now.ask), [high, setHigh] = useState(0), id = now.ask?.id;
  if (now.ask) last.current = now.ask;                                    // while it fades it still says what it said
  useEffect(() => { if (id) phone.tick('soft'); }, [id, phone]);
  const ask = last.current;
  if (!ask) return null;
  const { stands } = ask, done = stands === 'sent' || stands === 'held', waits = stands === 'asks' || stands === 'away', edge = l.d.edge[l.mode] ?? l.d.rim[l.mode] ?? l.c.line;
  return (
    <Animated.View testID="ask" pointerEvents={on ? 'auto' : 'none'} accessibilityElementsHidden={!on} importantForAccessibility={on ? 'auto' : 'no-hide-descendants'} onLayout={(e) => onHigh(e.nativeEvent.layout.height)}
      style={[styles.card, { bottom: foot, borderRadius: Math.min(l.shape.sheet, bar.radius), backgroundColor: l.ground, borderColor: edge, opacity: on ? 1 : 0, transform: [{ translateY: on || l.still ? 0 : page.gap }], transitionProperty: ['opacity', 'transform'], transitionDuration: [page.comesMs, page.comesMs] } as ViewStyle, l.d.shadow[l.mode] ? ({ boxShadow: l.d.shadow[l.mode] } as ViewStyle) : null]}>
      <Animated.View key={`${ask.id} ${ask.action} ${ask.target}`} style={rise(l.still ? 0 : page.gap, page.comesMs)}>
        <T testID="ask.action" as="inside">{ask.action}</T>
        <View style={{ marginTop: asks.gap, height: high ? Math.min(high, asks.most) : undefined, maxHeight: asks.most }}>
          <Scroll ground={l.ground}><View onLayout={(e) => setHigh(Math.ceil(e.nativeEvent.layout.height))}><T testID="ask.target" as="body">{ask.target}</T></View></Scroll>
        </View>
        {stands === 'away' ? <T testID="ask.says" as="quiet" style={{ marginTop: asks.gap }}>{ASK.away}</T> : null}
        <View style={{ marginTop: asks.slide, minHeight: asks.room }}>
          {waits || done ? <Slide testID="ask.slide" words={ASK.slide} done={done} fails={stands === 'away' ? ask : null} onEnd={() => her.answers(true, ask)} /> : <T testID="ask.says" as="body" colour="sub">{ASK.why[stands]}</T>}
        </View>
        <View pointerEvents={done ? 'none' : 'auto'} style={{ alignItems: 'center', opacity: done ? 0 : 1 }}>
          <Press testID="ask.no" label={waits ? ASK.no : WORDS.close} onPress={() => her.answers(false, ask)} style={styles.no}><T as="button" colour="sub">{waits ? ASK.no : WORDS.close}</T></Press>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
const styles = StyleSheet.create({ card: { position: 'absolute', left: bar.sideInset, right: bar.sideInset, borderWidth: 1, paddingHorizontal: sheet.side - 4, paddingTop: asks.pad, paddingBottom: asks.foot }, no: { height: asks.no, minWidth: 120, alignItems: 'center', justifyContent: 'center' } });
