// What her server holds for him, made up: the things of {"type":"holds"}, what a touch of his does to them, and the page that one of them is. Pure, so that the stub of her door (door-stub.ts), the
// tests and the mockup answer alike. The shapes, and the sentences that go with each state, are those of her side; nobody in here is real, and nothing of it ever happened.
import { HIGH } from './held-look.ts';

const receipt = (did: string, touched: readonly string[], lies: string, proof: string | null, steps: readonly (readonly [string, string])[], back?: 'touch') => ({ did: [did], touched, lies, proof: proof ? [proof] : [], who: 'My hands, on your PC.', steps, ...(back ? { back } : {}) });
const came = (when: string, words: string) => ({ how: 'said', when, words });

export type Made = { id: string; kind: string; stands: string; title: string; line: string } & Record<string, unknown>;
// the newest first: one of each way a job of hers can stand
export const THINGS: readonly Made[] = [
  {
    id: 'H7', kind: 'plain', lives: 'think', stands: 'now', tint: 4, project: 'Kiln', title: 'Go through the whole shop and tell', line: 'Counting which of the open points are really done.',
    came: came('7:34 AM', 'go through the whole shop and tell me what is still not done'), body: { text: '' }, steps: ['Counting which of the open points are really done.', 'Reading the shop from the front page on.'],
  },
  {
    id: 'H6', kind: 'change', lives: 'make', stands: 'ready', tint: 1, project: 'Lantern', title: 'A typo in the header', line: 'The header said Febuary, it says February now.', came: came('7:29 AM', 'the header says Febuary'),
    body: { before: { words: ['Febuary classes'] }, after: { words: ['February classes'] } }, proof: { says: 'The word stands right everywhere else.', more: [] }, asks: { by: 'slide', words: 'Put it in' },
    receipt: receipt('The header said Febuary, it says February now.', ['index.html'], 'In Lantern', 'The word stands right everywhere else.', [['7:29 AM', 'You asked.'], ['7:31 AM', 'It was ready.']]),
  },
  {
    id: 'H5', kind: 'plain', lives: 'think', stands: 'failed', tint: 1, project: 'Lantern', title: 'Booking without paying', line: 'The booking part is not in that folder, so there was nothing to look at.', came: came('7:08 AM', 'check if somebody can book a class without paying'),
    body: { text: '' }, result: { says: 'The booking part is not in that folder, so there was nothing to look at.' }, receipt: receipt('The booking part is not in that folder, so there was nothing to look at.', [], 'Only here', null, [['7:08 AM', 'You asked.'], ['7:10 AM', 'It did not work out.']]),
  },
  {
    id: 'H4', kind: 'made', lives: 'make', stands: 'done', tint: 4, project: 'Kiln', title: 'Glaze stock', line: 'Three glazes run out this month, Celadon first, in nine days.', came: came('6:03 AM', 'make me a page that shows which glazes run out'),
    picture: 'look.jpg', body: { sight: { picture: 'look.jpg', high: HIGH }, says: 'The days come from what you used in the last eight weeks.' }, open: { file: 'page.html', what: 'page' }, proof: { says: 'Every number was counted again from the stock list.', more: [] },
    result: { says: 'It’s on your desktop.', undo: 'touch' },
    receipt: receipt('Three glazes run out this month, Celadon first, in nine days.', ['Glaze stock.html'], 'On your desktop: Glaze stock.html', 'Every number was counted again from the stock list.', [['6:03 AM', 'You asked.'], ['6:05 AM', 'It was ready.']], 'touch'),
  },
  {
    id: 'H3', kind: 'plain', lives: 'make', stands: 'done', tint: 4, project: 'Kiln', title: 'A shorter price list', line: 'The price list has eight lines now instead of twenty.', came: came('2:33 AM', 'make the price list shorter'),
    body: { text: 'The price list has eight lines now instead of twenty.' }, proof: { says: 'All eight prices are the same as before.', more: [] }, answers: [{ id: 'back', words: 'Put it back in' }], result: { says: 'Taken back.' },
    receipt: receipt('The price list has eight lines now instead of twenty.', ['prices.csv', 'prices.html'], 'In Kiln', 'All eight prices are the same as before.', [['2:33 AM', 'You asked.'], ['2:35 AM', 'It was ready.'], ['3:35 AM', 'It went in.'], ['4:35 AM', 'You took it back.']]),
  },
  {
    id: 'H2', kind: 'change', lives: 'make', stands: 'done', tint: 1, project: 'Lantern', title: 'Opening hours on the website', line: 'The front page said 9 AM in two places, it says 10 AM now.', came: came('Jan 1, 11:33 AM', 'the sign says we open at nine but its ten, fix that'),
    body: { before: { words: ['Open 9 AM to 6 PM'] }, after: { words: ['Open 10 AM to 6 PM'] } }, proof: { says: 'The page was opened after the change, and no 9 AM is left.', more: [] }, result: { says: 'It’s in.', undo: 'touch' },
    receipt: receipt('The front page said 9 AM in two places, it says 10 AM now.', ['index.html'], 'In Lantern', 'The page was opened after the change, and no 9 AM is left.', [['Jan 1, 11:33 AM', 'You asked.'], ['Jan 1, 11:35 AM', 'It was ready.'], ['Jan 1, 12:35 PM', 'It went in.']], 'touch'),
  },
  {
    id: 'H1', kind: 'answer', lives: 'think', stands: 'done', tint: 4, project: 'Kiln', title: 'The November kiln bill', line: 'You fired eleven times at the day rate; at night it would have been 140 dollars less.', came: came('Dec 31, 7:33 AM', 'why is the kiln bill so high in november'),
    body: { text: 'Eleven of the sixteen firings began between 8 AM and noon, when power costs twice as much.\n\nThe five at night cost 96 dollars together, the eleven by day 380. Begun after 9 PM, all sixteen would have been about 336 dollars instead of 476.' },
    proof: { says: 'Added up from the sixteen lines of the kiln book and the price table of the power company.', more: [] }, result: { says: 'Found out.' },
    receipt: receipt('You fired eleven times at the day rate; at night it would have been 140 dollars less.', [], 'Only here', 'Added up from the sixteen lines of the kiln book and the price table of the power company.', [['Dec 31, 7:33 AM', 'You asked.'], ['Dec 31, 7:35 AM', 'It was ready.']]),
  },
];

// what she draws for him in the middle of a talk ("show me"): a page too, it lies in Think, and it says when she began it (at)
export const DRAWING: Made = {
  id: 'S1', kind: 'made', lives: 'think', stands: 'done', tint: 2, title: 'How a kiln cools', line: 'Fast at first, and then slower with every hour.', came: came('9:12 AM', 'show me how a kiln cools'),
  picture: 'look.jpg', body: { sight: { picture: 'look.jpg', high: HIGH } }, open: { file: 'page.html', what: 'page' }, result: { says: 'Drawn for you.' },
};

// no(why): his next touch does nothing, and the thing says why. draws(): one more thing, a drawing
export function makeHeldStub(first: readonly Made[] = THINGS) {
  let list = first, why: string | null = null;
  const done = new Set<string>(), acts: { n: number; on: string; does: string }[] = [];
  const turn = (x: Made, does: string): Made => {
    const page = x.kind === 'made', says = (says: string) => ({ ...x, stands: 'done', asks: undefined, answers: undefined, result: { says, undo: 'touch' } });
    if (why) { const no = why; why = null; return { ...x, result: { ...(x.result as object | undefined), says: no } }; }
    if (does === 'yes' && x.asks) return says('It’s in.');
    if (does === 'undo') return { ...x, answers: [{ id: 'back', words: page ? 'Put it back' : 'Put it back in' }], result: { says: page ? 'It’s off your desktop.' : 'Taken back.' } };
    if (does === 'back') return says(page ? 'It’s on your desktop.' : 'It’s in.');
    return x;
  };
  return {
    things: () => list, acts: () => acts, no: (says: string) => { why = says; }, none: () => { list = []; }, draws: () => { list = [{ ...DRAWING, at: Date.now() }, ...list.filter((x) => x.id !== DRAWING.id)]; },
    // the same touch with the same number counts once, and an id that is no more here changes nothing: the answer is the list all the same
    act(a: { n: number; on: string; does: string }) {
      const key = `${a.n} ${a.on} ${a.does}`;
      if (!done.has(key)) { done.add(key); acts.push({ n: a.n, on: a.on, does: a.does }); list = a.does === 'gone' ? list.filter((x) => x.id !== a.on) : list.map((x) => (x.id === a.on ? turn(x, a.does) : x)); }
      return list;
    },
  };
}

// the page of H4: as her side makes one, with everything in it. It loads nothing; its button shows that what runs in it runs. Its picture: held-look.ts. Her side puts a lock before the first byte of every page, and the lock lets no script of a page
// run in a browser where one of its doors is missing. So this one asks for the same doors, and its button answers only where a real page of hers would run
const DOORS = `<script>(()=>{try{const get=(C,k)=>Object.getOwnPropertyDescriptor(C.prototype,k).get;trustedTypes.createPolicy('default',{createHTML:(s)=>s});for(const k of['destination','userInitiated','downloadRequest'])get(NavigateEvent,k);for(const k of['url','sameDocument'])get(NavigationDestination,k);navigation.addEventListener('navigate',()=>{})}catch{document.write('<meta http-equiv="Content-Security-Policy" content="script-src \\'none\\'">')}})()</script>`;
const row = (name: string, left: string) => `<div class="r"><b>${name}</b><span class="n">${left}</span></div>`;
export const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; require-trusted-types-for 'script'; trusted-types default">${DOORS}<meta name="viewport" content="width=device-width,initial-scale=1"><title>Glaze stock</title><style>
:root{color-scheme:light dark;--t:#1c1b1f;--b:#faf8f5;--m:#6b6570;--l:#ddd6cf;--a:#b4532a}@media(prefers-color-scheme:dark){:root{--t:#f1eef4;--b:#151318;--m:#a39cab;--l:#332f38;--a:#f09a6b}}
body{margin:0 auto;font:17px/1.5 system-ui;color:var(--t);background:var(--b);padding:28px 20px 60px;max-width:680px}h1{font-size:28px;line-height:1.2;margin:0 0 6px}.s{color:var(--m);margin:0 0 24px}
.big{border-left:3px solid var(--a);padding:2px 0 2px 16px;margin:0 0 28px}.r{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid var(--l)}.n{color:var(--a);font-variant-numeric:tabular-nums}
button{font:inherit;padding:10px 16px;border-radius:12px;border:1px solid var(--l);background:none;color:inherit}
</style></head><body><h1>Three glazes run out this month</h1><p class="s">From your stock list, January 2</p><div class="big"><b>Celadon is gone in 9 days.</b> It takes two weeks to come, so it is late already.</div>${[row('Celadon', '9 days'), row('Tenmoku', '17 days'), row('Shino', '24 days'), row('Ash white', '2 months'), row('Iron red', '3 months'), row('Copper green', '4 months'), row('Matte black', '5 months')].join('')}<p><button onclick="this.textContent='Celadon, Tenmoku, Shino'">What to order</button></p></body></html>`;
