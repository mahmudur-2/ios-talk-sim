// What a touch on her small light means while something lies over the page. Pure, so a test can ask it.
import type { Over } from './here.ts';

export const FOLDS: readonly Over[] = ['earlier', 'holds', 'names'];       // lists that fold away again; the bar stays under them
// Her own sheets. The bar steps aside for them, and with it every sign of an open talk and the way to end it: so no talk begins in them, and one that the Action
// button opens takes them down. A thing that is open is none of them, and neither is the stand: there he talks about what he sees, and she hears him
export const SHEETS: readonly Over[] = ['answer', 'about', 'door', 'about-door'];
// One step back and nothing else: over her sheets and over the earlier talk always, and a talk that is open goes on as it was; over the two other lists while none is
export const goesBack = (over: Over, open: boolean): boolean => SHEETS.includes(over) || over === 'earlier' || (!open && FOLDS.includes(over));
