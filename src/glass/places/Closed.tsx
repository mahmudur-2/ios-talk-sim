// A place that is not open yet: what she cannot do, and what opens it. Nothing here can be touched or taken for a button.
import { CLOSED } from '../../look/words.ts';
import { Page } from './Page.tsx';

export const Closed = ({ id }: { id: keyof typeof CLOSED }) => <Page id={`${id}-closed`} first={CLOSED[id][0]} second={CLOSED[id][1]} />;
