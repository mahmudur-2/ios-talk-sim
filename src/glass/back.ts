// What a touch on her means: on her small light while something lies over the page, and on her seat in the bar. Pure, so a test can ask it.
import type { Where } from '../look/places.ts';
import type { Over } from './here.ts';

export const FOLDS: readonly Over[] = ['earlier', 'holds', 'names'];       // lists that fold away again; the bar stays under them
// Her own pages. The bar steps aside for them while no talk is open, and her small light over them is the way back: so no talk begins in them, and one that the Action
// button opens takes them down, for her words stand on the page below. A thing that is open is none of them: there he talks about what he sees, and she hears him
export const SHEETS: readonly Over[] = ['answer', 'about', 'door', 'about-door'];
// One step back and nothing else: over her sheets and over the earlier talk always, and a talk that is open goes on as it was; over the two other lists while none is
export const goesBack = (over: Over, open: boolean): boolean => SHEETS.includes(over) || over === 'earlier' || (!open && FOLDS.includes(over));
// An open talk shows itself and its End on every page. Over these, and over a thing that is open, the bar stays then, in the shape of the talk, and she sits in it, as in a
// place, and not over the page: one light, one place. So a page like that is left by its own ways, and a touch on her is his turn
export const isThing = (over: Over): boolean => over !== null && typeof over === 'object';
export const carried = (over: Over, open: boolean): boolean => open && (SHEETS.includes(over) || isThing(over));
// Her seat, the middle of the bar. In an open talk a touch on it brings the four names back, and they stand for one touch: whatever he touches next, the talk's signs are
// there again. Meanwhile its End stands over the names, for she goes on listening. So the next touch on her seat leads Home, or, where he is on Home, back to the talk; the
// pen stands in it only while no talk is open
export type SeatDoes = 'turn' | 'names' | 'home' | 'talk' | 'write';
export const seatDoes = (open: boolean, names: boolean, at: Where, over: Over): SeatDoes => (carried(over, open) ? 'turn' : open && !names ? 'names' : at !== 'home' ? 'home' : open ? 'talk' : 'write');
