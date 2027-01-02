# Known faults, and what is not proven

One line each: what he meets, where, and when it goes. A new fault stops a build; one that stands here does not. Whoever mends one takes its line out in the same commit.

## Known faults

- On an iPhone of 375 x 667 points (the SE) the touch area of her light covers her name: a touch on the name begins a talk. From 375 x 812 on it is right. Waits for build two.
- In a talk her ear takes any voice in the room for his, the television too, and she answers it. His way out today: shut her ear, or take the pen, which shuts it until his line has gone. When it goes is not decided.
- With the pen in a talk he meets a limit at 500 characters, about 90 words: "That's too long to send while we talk. End the talk, then send it." Without a talk there is none. When it goes is not decided.
- The page behind her name and her door show no sign of how to leave them. They follow a pull from anywhere, and a swipe from the left edge.
- When she cannot reach home, a touch on her light still opens a talk, for 30 seconds at the most. Nothing he says leaves the phone. The square ends it.

## Not proven by any check of this repository

What only a real iPhone can show:

- The ticks. An iPhone keeps them silent while its microphone is open, so the one that begins a talk goes out before the sound opens; nobody has felt it yet. The soft one, as the knob of his slide goes home, is asked for in the code, and no test asks for it.
- That the words in the note about the microphone open the iPhone's Settings. The walk `home microphone` touches them, and a test reads what the app then asks of the iPhone; no check sees the Settings open.
- The touches as the iPhone gives them (the slide, a hold on the bar, the swipe from the left edge), and how her light runs there.
- Her voice as the phone's sound moves: earbuds out of the ear in the middle of her answer, the loudspeaker, a call that rings. The order of Apple's notices is played in the tests by a made-up phone (goes-on.test.ts), and the Swift is compiled for a real one.
- The same on a locked phone: between two engines no sound runs, and there an iPhone puts an app to sleep. The app asks it for five seconds more (`bridge()` in PhoneSoundModule.swift); no check has seen whether they are needed, or enough.
- A talk from Wi-Fi to the cell. The tests tear a real line in the middle of her answer and of his words (her side, steady-voice.test.mjs); no check has done it with a phone in a car.
- The pull in the middle of a sheet. In a browser the page follows the finger itself; on an iPhone the list goes past its top by the phone's own scrolling. F10 tries it on the cloud's simulator and does not count.
- What stands behind the plus and the three ways of See: Apple's own pickers for a photo and a file, and the camera, which the cloud's simulator does not have. What becomes of a picture (upright, small, and without the place where it was taken) is checked on a Mac. Nobody has seen yet whether the keyboard comes back after a picker, and what the camera does to a talk that is open. In See that talk begins anew once she has the picture, where the phone has ended it.
- The ring: the iPhone's own question, a notice on the locked phone, and whether the profile of a build holds the right to it. The simulator's build has no profile, so nothing of it runs there (`src/push/rings.ts`).

What only her real server can show (the checks speak with a stand-in):

- He takes the pen in the middle of a sentence: that her server answers what he had said by then, as after his strike through the microphone, and that a line he sends before that answer is whole ends it and is the next turn. The phone's half is held by the tests of the pen (talk.test.ts); her half is read in her code and not run.

What only his own settings can show:

- That a build is signed and lands on his iPhone, as the daily app and as a second one beside it (`app-device.mjs`). The tests run the tool with made-up settings and no signing program.
