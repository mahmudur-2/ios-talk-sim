# Known faults, and what is not proven

One line each: what he meets, where, and when it goes. A new fault stops a build; one that stands here does not. Whoever mends one takes its line out in the same commit.

## Known faults

- On an iPhone of 375 x 667 points (the SE) the touch area of her light covers her name: a touch on the name begins a talk. From 375 x 812 on it is right. Waits for build two.
- In a talk her ear takes any voice in the room for his, the television too: she answers it, and a line he sends meanwhile gets "I'm still answering." His way out today: shut her ear, then take the pen. When it goes is not decided.
- With the pen in a talk he meets a limit at 500 characters, about 90 words: "That's too long to send while we talk. End the talk, then send it." Without a talk there is none. When it goes is not decided.
- With a wrong address or home asleep the first line he sends is answered: "The line to home is closed. Your words are still here: send them again in a moment." Every further one looks dead for as long as that sentence stands. The next version says it anew each time.
- The page behind her name and her door show no sign of how to leave them. They follow a pull from anywhere; the small bar at the top and the swipe from the left edge come in the next version.
- A talk he opened goes on under a page he opens during it (her whole answer, the page behind her name). That page shows no word that she listens and no End; only her small light and the phone's orange dot show it. His way out today: leave the page and touch the square, or say nothing until the talk ends by itself. The next version shows an open talk and its End on every page.
- A press on "Talk" from outside (the Action button, Siri, Spotlight) that comes while the app is not in front is kept until it is, however long that takes, and her ear opens then. In the next version such a press counts for five seconds.
- In an open talk a touch on her mark in the middle of the bar brings the four names back: the square is gone, and she still hears him. One touch on her light brings the bar with the square back; it also ends his turn or stops her, and it ends the talk where he had said nothing yet. In a place he touches the middle first, which brings him Home.
- While he writes in an open talk she still hears him, and the writing line has no square. For five minutes no silence of his closes the talk. His way out today: a touch on her small light brings the bar with the square back.
- When she cannot reach home, a touch on her light still opens a talk, for 30 seconds at the most. Nothing he says leaves the phone. The square ends it.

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
