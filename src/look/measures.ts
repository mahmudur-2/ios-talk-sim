// Every size, spring and time that the glass draws with, once. A screen reads them here and types none itself. The list is the truth for
// what is built; the design page gives the direction and the reasons and is corrected from here.
export const VERSION = 1;

// The bar: a floating pill; the chosen place is a bubble of three circles that runs from place to place.
export const bar = {
  sideInset: 16, height: 64, radius: 32,
  bottomTuck: 10, bottomMin: 12,                       // its bottom edge: max(safe area - tuck, min) above the screen's
  breathing: 8,                                        // room a list keeps between its last row and the pill's top
  bubble: [54, 45, 36] as const,
  plus: 44, plusGlyph: 28,                             // the seat in the middle
  icon: 25, labelSize: 11, labelWeight: '500' as const, labelTracking: 0.11, labelGap: 2, labelLine: 13,
  column: 64, touch: 72,
  restInkAlpha: { dark: 0.6, light: 0.68 },                // his own bar has 0.64 by day; at 0.68 its names hold 4.5 to 1 in all eight looks (Soft Bloom was at 4.2)
  closedAlpha: 0.5,                                    // a place she does not open yet: this much of a resting sign
  springs: {                                           // [stiffness, damping], mass 1
    circles: [[640, 40], [380, 30], [240, 23]] as const,
    follow: [1400, 70] as const,
    swellIn: [520, 30] as const, swellOut: [380, 22] as const,
    plusPull: [300, 14] as const, plusScale: [420, 12] as const, plusPress: [900, 40] as const,
    chosen: [260, 24] as const,
    wetIn: [1400, 70] as const, wetOut: [450, 42] as const,   // the seat takes the accent at once and lets it drain in about 220 ms
  },
  swell: 0.1,
  stretchVelocity: 2600, stretchMax: 0.2, stretchSquash: 0.45,
  fillet: { chain: 40, plus: 12, over: 26 },
  plusReach: 9, plusOverlap: 12, plusPull: 2.5, plusJoinKick: -1.2, plusSnapKick: 3.2, plusPressed: 0.86,
  iconDrop: 7.5, labelRise: 4, labelFade: 1.6,
  dragSlop: 12, substep: 0.004,
  part: 55, sign: 22, holdMs: 350,                     // in a talk the pill draws together: equal parts this wide; a hold on the middle brings that shape back
  talk: [380, 30] as const,                            // the pill draws together, steps aside, rides up to a keyboard
  fieldLine: 24, fieldLines: 5, overKeys: 8,           // as a writing line it grows by this much a line, up to so many; and stands so far over the keyboard
  outOfSight: 28,                                      // aside: so far below the edge that its shadow is gone too
  signal: 6, signalAt: [11, -10] as const,             // the point on a name: something in there waits for his yes
  end: { size: 44, over: 10, sign: 18 } as const,      // the four names are back while a talk goes on: its End then, so far over the pill's right end
} as const;

// Her light: one stage, and where it stands on a page.
export const light = {
  stage: 340, homeAt: 0.296,                           // the stage's centre, as a part of the screen's height
  seat: 44,
  crossMs: 600,                                        // from one state to another
  fast: { up: 30, down: 140 },                         // her centre follows the loudness like this ...
  slow: { up: 120, down: 420, behind: 70 },            // ... and her outer parts like this
  small: 0.34, smallAt: 96,                            // under a sheet or over the open lines: this much of the stage, this far from the top
  names: { down: 250, size: 0.78, short: [290, 0.55] as const },   // while her names are open; short: on a short phone
  floor: 0.12,                                         // while a line of hers goes on, her outer parts never fall under this
  breathS: 6.5, breath: 0.045,
  lean: 8,
  meltMs: 360,                                         // a point that he kept or let go
  least: 0.6,                                          // where the words on Home need the room, her stage gives way down to this
  // In a talk, on a page (light/Around.tsx), in the language of her card: she gathers while she listens, and opens while she speaks. ear: rings that come in to her: where one begins, at which part
  // of that it has gone into her, ms for its way, its line, how soft it is, how visible it is in silence and at his loudest. out: light that goes out of her to both sides of the screen: a soft disc (how
  // wide, how soft) on each side, drawn so much larger, so much wider than high, so far apart; from: its size before a word; how visible between two words and at her loudest; strong: its colour
  gathers: 0.8, opens: 1.05,
  ear: { rings: 2, across: 326, to: 0.48, ms: 3000, line: 1.5, soft: 11, star: 4, stands: 0.74, shows: [0.36, 1] as const },
  out: { disc: [100, 35] as const, grows: 2, wide: 1.5, apart: 62, from: 0.84, shows: [0.45, 1] as const, strong: 0.5 },
} as const;

// The one point that travels. bow, most: its way bows by this part of its length, and never by more px; copy: what falls onto a place; gathersMs: his
// words draw together into it; waitsMs, apartMs: the copy falls so long after it has landed, and the next one so much later; far: for the look's spring
export const fly = { bow: 0.12, most: 36, point: 9, copy: 5, gathersMs: 300, waitsMs: 400, apartMs: 140, far: 240, downMs: 90, upMs: 180 } as const;

// grows: what he reads as sentences grows with the phone's own setting for letters, up to this; the bar's names and labels do not
// comes, leaves: a page that changes; folds: a layer over Home is gone after this, and only then Home's words come; still: every movement when the phone asks for less; swing: a springy look swings at most this far past its end
// last: the older lines of a talk, a trace of what he has heard; reads: her last words while she listens again: the least share of ink that still holds 4.5 to 1 in all sixteen looks
export const page = {
  comesMs: 220, leavesMs: 140, foldsMs: 80, quickMs: 120, shift: 12, stillMs: 200, swing: 12, grows: 1.3, side: 26, top: 59, bottom: 34, short: 760,
  words: 336, more: 300, place: 320, wordMs: 220, wordGapMs: 80, wordRise: 4,
  under: 6, gap: 14, quiet: 10, buttons: 24, talk: 24, dim: 0.7, last: 0.45, reads: { dark: 0.6, light: 0.68 }, longMs: 5000,
  earlier: 170, written: 150, pull: 56, fade: 24, first: 16, below: 34, awayMs: 4000, unsureMs: 1000,
} as const;
export const press = { button: 46, wide: 52, pad: 22, tight: 10, slop: 12, gap: 10 } as const;      // tight: beside another one, each half the width
export const sheet = { from: 146, side: 24, pad: 26, foot: 40, head: 72, letGo: 120, flick: 900, late: 60, grip: [36, 5, 9] as const } as const;      // grip: wide, high, so far under its upper edge

// Her card on the lock screen: the model draws it from here, and so will the phone. at, text: px from the card's left edge; asleep, gathered,
// open: her body as a part of its box; ring: how far outside her edge one begins, and how visible; every: at most one change in so many ms
export const card = {
  side: 11, radius: 24, above: 150, sleeps: 64, asks: 72, talks: 116, reads: 140,
  box: 32, at: 32, text: 60, talkBox: 68, asleep: 0.42, gathered: 0.62, open: [1, 1.12] as const, dims: 0.6, muted: 0.55, dot: 3,
  ring: { from: 46, show: 0.34, ms: 1600, soft: 10 }, every: 2000, spill: [230, 150] as const, mute: 30, sign: 20, pill: 32, pillAt: 14,
  lamps: { columns: 25, rows: 5, apart: 14, across: 8, low: 0.1, lit: 0.9, step: 3 },
  toldMs: 1200, doneMs: 4000, asksMs: 30_000, awayMs: 8000, fallsMs: 2000,
} as const;

// The places and what lies behind her name
// pad: a line's room above and below; head: before the next heading; words: so high over the bar a place clears for what they say, and fades above it
export const list = { pad: 13, shelf: 15, head: 30, words: 210, fades: 120, right: 44 } as const;
export const name = { sign: 11, gap: 5, line: 1.4, drop: 1 } as const;                            // beside her name on Home: the small sign that it opens
export const names = { top: 8, line: 32, rise: 6, apart: 40, back: 30, rest: 22, stays: 500 } as const;   // apart, back: ms from line to line, as they come and as they leave; stays: ms before they fold
export const looks = { face: 34, apart: 44, fills: 0.88, ring: 1.5, off: 3, under: 10, words: 18, dot: 6, dotGap: 8, foot: 124 } as const;   // the row of her eight looks. apart: from middle to middle; fills: how much of its circle a body fills
// foldsMs: a sheet that fell is gone after this
export const shut = { area: 44, round: 30, sign: 12, line: 1.6 } as const;      // the way out of the page about her, at its top right corner
export const door = { foldsMs: 420, field: 44, between: 18, wayBack: 26 } as const;
export const slide = { height: 56, knob: 48, edge: 4, trail: 0.3, shows: 8, start: 4, near: 40, out: 56, holdMs: 700, pill: 32 } as const;   // his yes. shows: the trail stands there after so many px; start: so far a finger moves before the slide is its own; near: so close to its end the knob goes home by itself, under his finger; out: pulled back so far, it comes out again; holdMs: the check stands before the result; pill: his yes where nothing of his leaves
// a thing that waits for his yes, over the bar. most: six lines of her words, then they scroll; room: the height of the slide, also where a sentence stands in its place
export const asks = { pad: 20, foot: 6, gap: 8, most: 144, slide: 18, room: 56, no: 46 } as const;
// a sentence he can change. under: the row of its states; caption, from: what stands under it; dims: while it can still be taken back; travels: ms for what changes its seat, where the look has a spring and the page is a browser
export const line = { under: 10, words: 18, rows: 20, caption: 6, from: 6, goes: 14, dims: 0.4, travels: 360 } as const;
export const think = { point: 6, pointGap: 12, says: 4, block: 18, why: 8, caption: 12, answers: 14, high: 40, pair: 10, handle: 22, settled: 10 } as const;   // the shelf and the guesses. high: her two answers
// Make and Think, filled. apart, rows: between two pictures, beside and under each other; tall: no picture is taller, for a width of 1; under, when: its name, and the hour; few: a change
// of no more letters than this stands there as its words; point: before what is alive, out in the margin; breathMs: so it breathes while she is on it
export const work = { apart: 14, rows: 26, tall: 1.25, under: 10, when: 2, few: 44, says: 3, point: 8, pointGap: 9, breathMs: 2400 } as const;
export const starts = { pad: 15, sign: 20, line: 1.5, againMs: 800 } as const;                     // Think and Make while nothing lies there: a beginning in his own words, and the sign at its end. againMs: a second touch so soon is the same touch
export const taught = { rules: 22, says: 6, next: 20, runs: 22, from: 8, picture: 236 } as const;   // the sheet of an ability, a connection, a limit
export const minds = { apart: 14, caption: 290, under: 2, hand: 14, as: 6, wakes: 0.6, breathMs: 2400, sleeps: 0.4, wakingMs: 1500 } as const;   // the names she can take. hand: a line under them that has a handle stands so far off, or it takes the touches on the words over it; wakingMs: they stay so long when one is waking
export const chapters = { top: 34, apart: 26, state: 4, lines: 14, sunk: 0.45, goneMs: 140 } as const;   // the page about her: her three sentences, and the lines of the one that is open

// Home. talked: an answer that becomes an older line (up: it stands so far over her sentence's place, apart: between two of them), how an answer
// dims and his line fades, how many lines of an answer Home holds, and what he said that is longer than `long` letters gets a list of its own.
// one: what is longer than this is written sentence by sentence.
// quietMs: after so many quiet seconds what was written makes room for her sentence; noteMs: a note that is gone before that is never seen
export const talked = { up: 34, apart: 7, dimsMs: 600, fadesMs: 120, hidesMs: 200, answersMs: 260, lines: 4, older: 2, quietMs: 8000, noteMs: 400, long: 220, one: 110, sign: 20, copiedMs: 1500 } as const;
export const earlier = { apart: 18, under: 6, day: 26, tile: [54, 72] as const, point: 6, pointGap: 8, morning: 5, evening: 18, quietMs: 30 * 60_000 } as const;   // morning, evening: the hours at which his day turns, and his night begins; quietMs: after so long without a word a new stretch of talk begins, and it says its hour
export const holds = { pad: 15, point: 9, petal: [10, 7] as const, corner: 2, pointGap: 12, reminders: 2, words: 18, wordHigh: 44, picture: 44, pictureGap: 14, rise: 8, apart: 40, letGo: 96, flick: 900, leavesMs: 200, undoMs: 5000, undoHigh: 44, over: 12, check: 12, bar: [10, 2] as const } as const;
// most: as many as she looks at in one answer; goesMs: one turn of the sign while something is on its way; switch: the private one (wide, high, its edge); lock: the small sign on a private tile
export const gives = { area: 44, plus: 20, line: 1.7, mic: 22, send: 36, block: [14, 18] as const, over: 8, tile: [54, 72] as const, tileGap: 12, wide: 112, corners: 16, most: 3, out: 16, cancel: 80, level: 1.5, close: 16, goesMs: 900, switch: [34, 20, 2] as const, lock: 18 } as const;

// A thing, open. dot: its point before the label; his: his words under it; more: the lines of the proof; ghost: what was lost between two rows; steps:
// how the two older ones show; sign, area: the two small arrows of an answer that goes deeper; wide, high, down: a box of her drawing; long: an answer
// of more letters than this gets so much more of the row than the other
export const thing = { dot: 8, dotGap: 8, his: 10, picture: [54, 72] as const, pictureGap: 16, title: 14, body: 16, facts: 8, reason: 14, worry: 10, or: 14, proof: 16, check: 14, checkGap: 8, more: 8, line: 6, wonders: 14, answers: 20, long: [16, 1.4] as const } as const;
export const bars = { label: 64, labelGap: 8, high: 8, most: 225, apart: 12, number: 48, ink: 0.7, ghost: 0.4, ms: 500, gapMs: 120 } as const;
export const steps = { shown: 3, gap: 8, rise: 16, dims: [1, 0.6, 0.4] as const } as const;
export const draft = { face: 28, gap: 10, under: 10 } as const;
export const heard = { paragraph: 14, label: 22, line: 12, words: 8, apart: 18 } as const;
export const deeper = { sign: 22, area: 44, over: 16, level: 16, wide: 150, high: 56, down: 34, pad: 10, most: 6, head: 8, arrow: 0.6, spread: 1.25, pinch: 0.8 } as const;
export const idea = { reason: 14, number: 22, turns: 20 } as const;
// a thing she made. made: so much of a long page shows in the sheet; itself: the page over the whole screen (back: how high the word is that leads back, pulls: so far it gives way to a finger that pulls it from the left edge, rises: px it comes from where it has
// no picture); change: before and after (mark: how strongly the new words are marked; high: no picture is taller)
export const made = { high: 340 } as const;
export const itself = { back: 44, gap: 12, pulls: 0.35, rises: 24 } as const;
export const change = { under: 6, between: 14, apart: 12, mark: 0.22, high: 360 } as const;
export const receipt = { block: 20, line: 6, who: 20, handle: 14, when: 76, step: 8 } as const;

// first, next: how high the camera stands over the whole width, and the two other ways under it
// See. sight: a picture with her light on its spot (dims: the rest of the picture keeps this much; off: the ring stands so far outside the part; point: her light on its way; restMs: before she
// looks whether the sheet stands, and then after each askMs); shows: the place and what follows from a sight (column: a kept step; fact: a date or a sum). large: what he shows her stands no higher than
// this part of the screen; dims: it is no clearer than this until she has it; small: the ways once more, small beside her first line (the sign, the gap); file: a file stands there as a block (its edges);
// lastsMs: so long it lies before her at home after she had it, and so long it stands there for him
export const sight = { high: 300, dims: 0.62, off: 6, corners: 8, line: 2, band: 14, glow: 0.22, point: 8, opensMs: 320, restMs: 180, askMs: 50, tries: 40 } as const;
export const shows = { row: 18, tile: [104, 138] as const, first: 196, next: 132, gap: 12, sign: 28, line: 1.7, caption: 8, under: 16, factGap: 10, fact: { fontSize: 22, lineHeight: 28 }, step: 12, column: 107, pairs: 18, means: 2, large: 0.33, dims: 0.6, small: [22, 8] as const, file: [18, 22] as const, lastsMs: 10 * 60_000 } as const;
