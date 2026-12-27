# Known faults, and what is not proven

One line each: what he meets, where, and when it goes. A new fault stops a build; one that stands here does not. Whoever mends one takes its line out in the same commit.

## Known faults

- On an iPhone of 375 x 667 points (the SE) the touch area of her light covers her name: a touch on the name begins a talk. From 375 x 812 on it is right. Waits for build two.
- In a talk her ear takes any voice in the room for his, the television too: she answers it, and a line he sends meanwhile gets "I'm still answering." His way out today: shut her ear, then take the pen. When it goes is not decided.
- With the pen in a talk he meets a limit at 500 characters, about 90 words: "That's too long to send while we talk. End the talk, then send it." Without a talk there is none. When it goes is not decided.
- With a wrong address or home asleep the first line he sends is answered: "The line to home is closed. Your words are still here: send them again in a moment." Every further one looks dead for as long as that sentence stands. The next version says it anew each time.
- The page behind her name and her door show no sign of how to leave them. They follow a pull from anywhere; the small bar at the top and the swipe from the left edge come in the next version.

## Not proven by any check of this repository

What only a real iPhone can show:

- The ticks. An iPhone keeps them silent while its microphone is open, so the one that begins a talk goes out before the sound opens; nobody has felt it yet. The soft one, as the knob of his slide goes home, is asked for in the code, and no test asks for it.
- That the words in the note about the microphone open the iPhone's Settings. The walk `home microphone` touches them, and a test reads what the app then asks of the iPhone; no check sees the Settings open.
- The touches as the iPhone gives them (the slide, a hold on the bar), and how her light runs there.
- The pull in the middle of a sheet. In a browser the page follows the finger itself; on an iPhone the list goes past its top by the phone's own scrolling. F10 tries it on the cloud's simulator and does not count.

What only her real server can show (the checks speak with a stand-in):

- He writes in a talk for longer than her server listens to a silence (60 seconds): that it then ends the turn with `empty` and takes the next start on the same line. The phone's half is held by the test "while he writes, his silence closes no talk"; her half is read in her code and not run.
- That the noise of his room (no voice), while he writes in a talk with her ear open, is not taken for his words.

What only his own settings can show:

- That a build is signed and lands on his iPhone, as the daily app and as a second one beside it (`app-device.mjs`). The tests run the tool with made-up settings and no signing program.
