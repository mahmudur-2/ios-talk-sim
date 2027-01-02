// A sentence of hers, taken apart or changed. Pure, so a test can run it, and the pretend one changes hers the same way.
import type { Line } from '../../contract/things.ts';
import { handlesOf } from '../handles.ts';

// her first sentence, and what comes after it
export const twoOf = (says: string): [string, string] => { const at = says.search(/[.?!] /); return at < 0 ? [says, ''] : [says.slice(0, at + 1), says.slice(at + 2)]; };
// the sentence with other words in its n-th handle
export const saying = (says: string, n: number, words: string) => { let k = 0; return says.replace(/\[[^\]]*\]/g, (old) => (k++ === n ? `[${words}]` : old)); };
// which handle can say these words (-1: none)
export const handleFor = (line: Line, words: string) => line.choices?.findIndex((c) => c.includes(words)) ?? -1;
// a handle with two states: the other one, where it can be taken now
export const other = (line: Line, says: string, n: number) => { const c = line.choices?.[n], two = c?.length === 2 ? c[c[0] === handlesOf(says)[n] ? 1 : 0] : null; return line.off?.some(([w]) => w === two) ? null : two; };
