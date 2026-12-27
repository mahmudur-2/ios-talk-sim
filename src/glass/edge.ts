// Past which edge of a list a finger pulled it. It counts only where the stroke began with the list at that edge: whoever draws a long page back to its top stays
// on it, however far his finger goes. Pure, so a test can run it.
export type Edge = 'start' | 'end';
// stood: where the list stood when the finger came; rest: how far it can scroll; past: so many px beyond an edge, less than 0 beyond its end; least: what has to be passed
export const edgeOf = (stood: number, rest: number, past: number, least: number): Edge | null => (past > least && stood < 2 ? 'start' : past < -least && stood > rest - 2 ? 'end' : null);
