// How he begins in Think and in Make: two ways to tell her, and, for as long as nothing lies there yet, beginnings in his own words. One that is whole goes to her at a touch; one that ends in … opens his
// line with it, and he writes the rest. The sign at its end says which of the two it is.
import { useRef } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { bar, press, starts } from '../../look/measures.ts';
import { STARTS } from '../../look/words.ts';
import { lost } from '../her.ts';
import { useGlass, useHer } from '../here.ts';
import { Button, Press, T, useLook } from '../look.tsx';
import { List } from './List.tsx';

type Id = keyof typeof STARTS.ideas;
// in an open talk she hears him already: there is nothing to begin
export function Ways({ id }: { id: Id }) {
  const { talk, write } = useGlass(), { now } = useHer();
  return (
    <View style={{ flexDirection: 'row', gap: press.gap }}>
      <View pointerEvents={now.open ? 'none' : 'auto'} style={{ opacity: now.open ? bar.closedAlpha : 1 }}><Button testID={`say-${id}`} words={STARTS.say} onPress={() => talk()} /></View>
      <Button testID={`write-${id}`} words={STARTS.write} second onPress={() => write(true)} />
    </View>
  );
}

// a beginning that he left in his line as it was is not his own writing: another one takes its place
const BEGUN = Object.values(STARTS.ideas).flat().map((x) => x.replace('…', '').trim());
const SIGNS = { goes: 'M10 16V4.6M5.2 9.2L10 4.4L14.8 9.2', begins: 'M4.4 15.6L5.3 12L12.9 4.4A1.9 1.9 0 0 1 15.6 7.1L8 14.7L4.4 15.6Z' } as const;
export function Ideas({ id }: { id: Id }) {
  const { her } = useHer(), { talk, write, size } = useGlass(), { c } = useLook(), ideas: readonly string[] = STARTS.ideas[id], went = useRef(0);
  const takes = (words: string, begins: boolean) => {
    if (lost(her.now())) { talk(); return; }                                 // no way to her yet: it leads to the page where he gives it, like every touch that begins a talk
    const { draft, given } = her.now(), his = draft.trim() !== '' && !BEGUN.includes(draft.trim());
    if (!begins && Date.now() - went.current < starts.againMs) return;       // the second of two quick touches: she has it
    // it goes alone. A picture that waits in his line would go with it, and he would not see it go: then the line opens, and he sends both himself
    if (!begins && !given.length && her.write(words)) { went.current = Date.now(); if (his) her.draft(draft); return; }
    if (!his) her.draft(words);                                              // what he had begun to write himself is never lost
    write(true);
  };
  return (
    <List first label={STARTS.label}>
      {ideas.map((idea, i) => {
        const begins = idea.endsWith('…'), words = begins ? idea.slice(0, -1) : idea;
        return (
          <Press key={idea} testID={`idea-${i}`} label={idea} onPress={() => takes(words, begins)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: starts.pad }}>
            <T as="body" style={{ maxWidth: size.words - starts.sign - press.gap }}>{idea}</T>
            <Svg width={starts.sign} height={starts.sign} viewBox="0 0 20 20"><Path d={SIGNS[begins ? 'begins' : 'goes']} stroke={c.sub} strokeWidth={starts.line} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
          </Press>
        );
      })}
    </List>
  );
}
