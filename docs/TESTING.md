# Testing

| Command | What it checks | Needs |
|---|---|---|
| `npm test` | Openness, engine, audit, scoring, case file, session files, key handling, SDK message decoding | Nothing |
| `npm run check` | Types, `npm test`, and both builds with the web demo's safety check | Nothing |
| `npm run test:e2e` | Whole games in a real browser and in the desktop app | Edge, or `BROWSER_CHANNEL=chrome` |
| `ONLINE=1 npm run test:e2e` | Also sends a made-up key to Presage and checks how the refusal is shown | Internet |
| `npm run bench` | Whether changes land inside a **real person's** blinks | Presage key, webcam, about 15 minutes |

In PowerShell, write `$env:ONLINE = 1; npm run test:e2e`.

## What the automatic tests cannot tell you

They use synthetic signals built from published blink timings, a made-up eye, and Chromium's fake camera. None of them involves a person. They show that the logic is right if the signal behaves as described. Only the bench shows whether it does.

## The bench

Sit about 60 cm from the screen with a light in front of you.

1. `npm run bench`, enter your key, and go through the seat check and calibration.
2. Work down the list on the right: time the screen and camera, 40 normal blinks, 30 slow blinks, 30 seconds of looking down, then the noticing check. Repeat the noticing check until the table stops asking for it.
3. The verdict appears in the table. Press "Save the results".
4. Copy the numbers and the verdict into `DECISIONS.md`, with the sample size, whatever they are.

**The first step switches the whole picture between black and white, less than twice a second, for 14 seconds.** Skip it if flashing light affects you.

As an independent check, film your eye and the screen together with a phone in slow motion for ten blinks.

"Play the story" goes straight into the game with the calibration and delay just measured.

During any live game, Ctrl+Shift+T opens a panel with the reading rate, data age, commit delay and the last closure.
