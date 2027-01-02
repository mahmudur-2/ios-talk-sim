// One view for each kind of thing. A new kind is one entry in contract/things.ts and one file here; a kind that is not here is shown plainly (Open.tsx).
import type { ComponentType } from 'react';
import type { Kind, ThingOf } from '../../contract/things.ts';
import { Answer } from './Answer.tsx';
import { Change } from './Change.tsx';
import { Deeper } from './Deeper.tsx';
import { Draft } from './Draft.tsx';
import { Idea } from './Idea.tsx';
import { Guide } from './Guide.tsx';
import { Letter } from './Letter.tsx';
import { Made } from './Made.tsx';
import { Offer } from './Offer.tsx';
import { Pick } from './Pick.tsx';
import { Plain } from './Plain.tsx';
import { Talked } from './Talked.tsx';
import { HisWords } from './Words.tsx';

export const KINDS: { [K in Kind]?: ComponentType<{ thing: ThingOf<K> }> } = { answer: Answer, change: Change, made: Made, deeper: Deeper, draft: Draft, idea: Idea, offer: Offer, pick: Pick, plain: Plain, words: HisWords, guide: Guide, letter: Letter, talked: Talked };
// a kind whose own picture stands where his words and the title would
export const OWN: ReadonlySet<Kind> = new Set<Kind>(['letter', 'guide']);
