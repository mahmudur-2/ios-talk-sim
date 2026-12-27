import type { ThingOf } from '../../contract/things.ts';
import { sheet } from '../../look/measures.ts';
import { useGlass } from '../here.ts';
import { Words } from '../Words.tsx';

// her words for it; where she has none yet, how it stands, unless that is its title already
export function Plain({ thing: { body, line, title, result } }: { thing: ThingOf<'plain'> }) {
  const { size } = useGlass(), says = body.text || (result || line === title ? '' : line);
  return says ? <Words as="inside" text={says} max={size.width - 2 * sheet.side} left still /> : null;
}
