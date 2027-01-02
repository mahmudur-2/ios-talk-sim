// The app's own words, each once. (What she says of herself comes from her.) A screen types none itself. The list is the truth for what is
// built; the design page is corrected from here. [Square brackets] make a handle: words he can touch.
export const VERSION = 1;

// what a control is called: read aloud by the phone, never drawn
export const WORDS = {
  seat: { write: 'Write to her', home: 'Home', names: 'Show the places', talk: 'Back to the talk' },
  talk: { ear: 'Close her ear', earShut: 'Open her ear', write: 'Write instead', end: 'End' },
  light: { rest: 'Talk to her', talking: 'Done speaking', cutIn: 'Stop her and talk' },
  states: { idle: 'She rests', listening: 'She listens', thinking: 'She thinks', speaking: 'She speaks', away: 'She can’t be reached' },
  name: 'Her name. How she looks, and her door', back: 'Back', send: 'Send', close: 'Close', older: 'Older lines',
} as const;

const LOST = 'I don’t know the way home yet.';

// Home, while nothing is said
export const HOME = {
  nothing: 'Nothing waits on you.', next: 'Next',                           // next: read aloud before the hour of her next reminder
  news: 'I have something to tell you.',
  away: 'I can’t reach home right now.',
  awayKeeps: 'Say it anyway. I’ll keep it and take it home.',               // only where the phone truly keeps it
  hint: 'Touch her and talk.', hintNamed: 'Touch her, or say her name.',    // the second only on a phone that hears her name
  write: 'Write to her',
  before: 'Nothing before this.',
  holding: 'I’m holding nothing. Say a thing and it’s mine.',
  slow: 'One moment.',
  noDoor: `${LOST} [Give me my address.]`,
} as const;

// How each place begins: the words of hers, and the quiet line under them.
export const FIRST_LINES = {
  think: ['[Say all of it]. I won’t cut in.', 'Or ask me to [explain something], or to [test an idea].'],
  see: ['Show me.', 'Or [a file].'],
  make: ['What should exist?', 'Tell me, and I make it on your PC.'],
  teach: ['Teach me something.', 'Give me [a link], [a program at home], or say what I should keep.'],
} as const;

// A place that is not open yet: what she cannot do, what opens it, and what she says once on the day it opens
export const CLOSED = {
  think: ['I can’t show you what I find out yet.', 'It opens when home can bring it to your phone.', 'What I find out for you stands here now.'],
  see: ['I can’t look yet.', 'It opens when home can take a picture from you.', 'I can look now. Show me something.'],
  make: ['I can’t show you my work here yet.', 'Say on Home what should exist, and I make it on your PC.', 'I have hands now. Tell me what should exist.'],
} as const;

// Teach, as long as her side has no hands and no doors: what she can do, and where she ends. by: the ability she names, or the tool in her
// code, that makes the sentence true. shows: only while that place is closed
export const TEACH = {
  can: ['WHAT I CAN DO', [
    { says: 'We talk, and you can cut me off.', by: 'talk' },
    { says: 'You write, and I write back.', by: 'talk' },
    { says: 'You give me a picture or a file, and I look at it.', by: 'toss' },
    { says: 'I make and change things on your PC, and show them to you here.', by: 'holds' },
    { says: 'I keep our earlier talk.', by: 'history' },
    { says: 'I ring you when a reminder is due, also on your locked phone.', by: 'reminders' },
    { says: 'I look things up and tell you where I found them.', by: 'look_up' },
    { says: 'I calculate. I don’t guess.', by: 'calculate' },
    { says: 'I say what waits on you.', by: 'what_waits' },
    { says: 'I write down what you decide.', by: 'write_down' },
    { says: 'I think on something and tell you later.', by: 'think_deeper' },
  ]],
  ends: ['WHERE I END', [
    { says: 'I can’t look at a picture or a file yet. A road for them at home opens that.', until: 'toss' },
    { says: 'What I make and change on your PC, I can’t show you here yet.', until: 'holds' },
    { says: 'I can’t bring you news on a locked phone yet. A door at home opens that.', until: 'push' },
    { says: 'I can’t ring you yet. Until then I tell you a reminder at your next word.', until: 'reminders' },
    { says: 'I can’t just listen yet while you think aloud. I answer when you pause.', until: 'think' },
  ]],
} as const;

// How he begins in Think and Make. say, write: the two ways to tell her; ideas: his own words, for as long as nothing lies there yet. One that ends with … is a beginning, and he writes the rest; any other goes to her as it stands
export const STARTS = {
  say: 'Say it', write: 'Write it', label: 'Or begin with',
  ideas: {
    think: ['What should I do first today?', 'What waits on me?', 'What did I decide this week?', 'Look this up for me: …'],
    make: ['Make me a page that shows …', 'Write a letter to …', 'Build me a small tool that …', 'Find the file on my PC with …'],
  },
} as const;

// Make and Think, filled with what is really there (glass/places/work.ts). hard: how Think begins for as long as she cannot take a long talk; under: the quiet line there, by what can come to stand in it
export const WORK = {
  hard: 'Ask me something hard.', now: 'Now', ahead: 'Ahead', found: 'Found out', tomorrow: 'Tomorrow', alarm: 'as an alarm',
  under: { found: 'I look it up, think it through, and it stands here.', ahead: 'What I remind you of stands here.' },
} as const;

// Think and Teach, once her side opens them
export const THOUGHTS = { older: '[Older]', label: 'Guesses', right: 'You’re right', wrong: 'Wrong', own: '[Make a guess of your own.]', settled: '[Settled]' } as const;
export const TAUGHT = {
  can: 'What I can do', reach: 'What I can reach', ends: 'Where I end', fresh: 'new', short: '[Or pick from a short list]', gives: 'A link or a command',
  rules: { may: 'May', asks: 'Asks first', never: 'Never' }, nothing: 'Nothing.', tries: 'Try it', letGo: 'Let it go', gone: 'Let go. [Undo]', undo: 'Undo',
  reaches: 'It reaches', away: '[Take it away]', later: 'Later', read: 'What I read', wants: 'It wants to:',
} as const;

// Behind her name
export const ABOUT = {
  look: 'How I look',
  rest: 'How I look, and the rest of me.',
  modes: { light: 'Light', dark: 'Dark' },
  answers: 'Home answers.', silent: 'Home doesn’t answer.', lost: LOST,
  door: 'My door at home.', why: 'I can’t hear or read you until I have these three. They are on my PC at home.',       // why: only while no door is kept
  fields: { address: 'Address', clientId: 'Key, first part', clientSecret: 'Key, second part' },
  save: 'Keep it', wrongAddress: 'That is not an address I can use. It begins with https and has nothing behind the name.',
  missingKey: 'One part of the key is missing.', notKept: 'The phone did not keep it. Try again.', notRead: 'The phone did not give my address back.',
  wayBack: 'The way back',
  wayBackSays: 'If I am wrong since the last change at home, this sends me back to the version before.',
  wayBackSlide: 'Slide to send me back', wayBackSent: 'Sent. I’m returning to the version before.',
  wayBackNone: 'I’m going back already, or there is no version before this one.', wayBackRefused: 'My door refused that.', wayBackAway: 'I can’t reach home to ask for that.',
  phoneSettings: 'Open the iPhone’s Settings',
  build: 'Build',
  renewed: 'Renewed', renewNext: 'Something newer is here. It begins when you open me anew.',                    // the app's own screens (src/renew/renew.ts)
  renewsOn: 'I renew my screens by myself. [Turn that off]', renewsOff: 'My screens stay as you installed them. [Renew them again]',
  waitsNone: 'Nothing waits on this phone.', waitsOne: 'One thing waits on this phone.', kept: 'Kept.',
} as const;

// The phone hears her name by itself (sound/hark.ts). off, on: the line with his switch on the page about her; under: what it means, or why it does not hear now; home: the sign for as long as it hears
export const NAMED = {
  off: (name: string) => `Say “Hey ${name}” and I listen. [Turn that on]`, on: (name: string) => `I hear you say “Hey ${name}”. [Turn that off]`,
  offUnder: 'Also while your phone is locked. Only the phone listens for it; nothing leaves it before you call me. The orange dot stays on.',
  onUnder: 'Also while your phone is locked. I rest in a call, and under 30 % battery.',
  rests: { talk: null, begins: null, battery: 'I rest: the battery is under 30 %.', away: 'I rest: something else has the microphone.', touch: 'The iPhone did not give me the microphone back yet.', microphone: 'This app may not use the microphone. That is in the iPhone’s Settings.' },
  home: (name: string) => `hears “Hey ${name}”`,
  lost: (name: string) => `I can’t hear “Hey ${name}” any more: the iPhone kept the microphone. Open me once, and I hear it again.`,
} as const;

// The notes of the talk (shell/talk.ts, N1 to N19), as she says them in this app. The talk keeps its own words, because the window on the
// PC reads them there; a note that has no sentence here is a red test.
export const NOTES = {
  N1: 'I heard nothing. Touch me and try again.', N2: 'I’m still answering.', N3: 'My ears aren’t ready. Try again.', N4: 'My voice didn’t come through. My words are here.',
  N5: 'I have no room to answer right now. Try again in a while.', N6: 'I couldn’t answer that. Ask again.', N7: 'The line to home dropped. I’m opening it again.',
  N8: 'A call or another app took the sound. Touch me to go on.', N9: 'The microphone is off for me. [Turn it on in the iPhone’s Settings.]', N10: 'The phone’s sound didn’t start. Touch me and try again.',
  N11: 'The line to home dropped. Touch me again.', N12: 'I heard nothing more, so I stopped listening.', N13: 'Something else has the sound. I go on when it’s free.', N14: 'I didn’t get the end of that. Say or write the rest again.',
  N15: 'That’s too long to send while we talk. End the talk, then send it.', N16: 'The line to home is closed. Your words are still here: send them again in a moment.',
  N17: 'My door at home didn’t open. Check your internet, then [my address] behind my name.', N18: 'My door at home refused this phone. Check [the two parts of the key] behind my name.',
  N19: 'The line to home dropped. Send it again.',
} as const;

// A thing of hers that waits for his yes (glass/Ask.tsx). What it is she says herself; these are the app's
export const ASK = {
  slide: 'Slide to say yes', no: 'Not now', away: 'I can’t reach home. Slide again in a moment.',
  why: {
    late: 'That waited too long, so I left it. Ask me for it again.', used: 'That is answered already.',
    changed: 'It has changed since, so I left it. Ask me for it again.', unknown: 'I don’t have that one any more. Ask me for it again.',
  },
} as const;

// Her card on the lock screen. One line at a time; none names a thing, because the phone is locked
export const CARD = {
  hands: 'One thing is in my hands.', ready: 'One thing is ready.', one: 'One thing waits for you.', two: 'Two things wait for you.',
  yes: 'Yes', first: 'Waiting for the first sentence.',
} as const;

// A long answer of hers, what he hands her while he writes, his voice note, the days of the earlier talk
export const TALKED = {
  whole: 'Here is [the whole answer].', copy: 'Copy all of it', copied: 'Copied',
  days: { today: 'Today', night: 'Last night', yesterday: 'Yesterday' },
  week: { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' },
} as const;
export const GIVES = {
  plus: 'Give her something', photo: 'Photo', out: 'Take it out',
  private: 'Keep it private', on: 'On', off: 'Off', goes: 'On its way',
  note: 'Hold to say a voice note', cancel: 'Let go to cancel',
  has: 'I have it.',                                                       // what came without a word of his, and not before she has it
  // why it is not with her. (Her gate that refuses the phone has its note already: NOTES.N18)
  not: {
    away: 'That didn’t reach home. It is still here: send it again in a moment.', later: 'That’s a lot for one hour. Send it again a little later.',
    full: 'My room at home is full. I can’t keep it.', big: 'That one is too big for me. I take files up to 6 MB.', unread: 'I can’t open that one. Another one may work.',
    camera: 'The camera is off for me. [Turn it on in the iPhone’s Settings.]',
  },
} as const;
// A thing, open. (What it asks and what became of it are her words.)
export const THING = {
  undo: 'Undo', takeBack: 'Slide to take it back', receipt: '[The receipt]', picture: 'His picture', close: 'Close the picture', deeper: 'Go deeper', back: 'Go back',
  came: { said: 'You said', wrote: 'You wrote', shared: 'You shared', showed: 'You showed' }, to: 'To',
  heard: 'What I heard in it', yours: 'Yours', leave: 'Leave it', away: 'I can’t reach home. Try again in a moment.', letGo: '[Let it go]',
  page: 'Open the page', opens: '[Open the page]', pageAway: 'I can’t reach that page right now. [Try again]', before: 'Before', after: 'After',
} as const;
// What she did for it, and what he can do about that
export const RECEIPT = { did: 'What I did', touched: 'What I touched', lies: 'Where it lies', proof: 'Proof', back: 'Take it back', keep: 'Keep this', steps: '[Show every step]', first: '[The receipt]' } as const;
// What she holds, in its three layers
export const HOLDS = {
  needs: 'Needs you', motion: 'In motion', done: 'Done',
  reminder: { done: 'Done', hour: 'In an hour' },
  more: ['and one more', 'and two more', 'and three more', 'and four more', 'and five more', 'and more'],
  gone: 'Let go. [Undo]',
  show: 'Show me', later: 'Later', waits: 'It waits for your yes.',                                // Home, when there is something for him to see; the sentence over them is hers
} as const;
// After a mind's name, beside her name on Home, while it wakes
export const MIND = { wakes: 'is waking' } as const;
// Under her name: who thinks for her, and how hard. The words of the two handles are home's, and so is why one of them cannot be taken now. not: his choice did not go through
export const THINKS = {
  says: 'As [who], at [how much] effort.', today: 'For today.', stays: 'Until you change it.', back: 'Back to usual', until: 'until',
  not: { asleep: 'That one sleeps right now.', no: 'That didn’t go through. I think as before.', away: 'I can’t reach home to change that.' },
} as const;
// See: the ways in, her word once she has what he shows her, what a touch does on one that did not get there, and where he is in a guide
export const SEE = { newest: 'Your newest screenshot', shots: 'Screenshots', camera: 'Camera', photos: 'Photos', file: 'File', has: 'I have it. Ask me.', again: 'Send it again', step: ['Step', 'of'] } as const;
