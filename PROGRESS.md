# Progress

As of 23 December 2026. "Done" means built and checked as described. Anything that needs a real person or a public account is listed as not done.

| Milestone | State | What was checked |
|---|---|---|
| 1. Timing go/no-go | **Not done: needs a person** | Bench is built and works with a made-up eye. No verdict on a real eye |
| 2. Application shell and consent | Done | Desktop tests: decline path, key encrypted and forgotten, refused key explained, clean exit, no session files written |
| 3. Signal adapter, recording, replay | Done, live part unverified | Decoding tested against the SDK's own message classes. The real SDK started and took frames from a fake camera. No real face has been read |
| 4. Calibration, engine, audit | Done, untuned | Unit tests with synthetic signals; full run with a made-up eye 45 ms late |
| 5. Scene engine | Done | Case validator; one draw call per change |
| 6. Case 01 art and story | Done, no player test | 14 beats, 10 quiet changes, every state looked at |
| 7. Interview and verdict | Done | Every ending tested; whole form played by keyboard |
| 8. Behind Your Eyelids | Done | Works from a saved file alone; reduced-motion version looked at |
| 9. Eye Test | Done | Automatic test noticed 12 of 12 and one false alarm was counted. No person has taken it |
| 10. No-camera modes, web demo | Done, **not published** | Keyboard, touch, phone on its side, phone upright |
| 11. Player testing, performance, accessibility | **Partly** | Soak test and contrast below. No players, no live sessions |
| 12. Repository, video, submission | **Partly** | Repository, documents and post draft ready. No video. Nothing published |

## Measurements

All on one Windows 11 laptop, with the simulated eyelid.

- **Ten games in a row, in one page:** no errors. Memory after clean-up went from 2.6 MB after the first game to 2.8 MB after the tenth. 11 frames in 146 seconds took longer than 33 ms (the longest 69 ms), while other programs were busy.
- **Drawing a change:** at most 0.1 ms.
- **Brightness:** no story change alters the whole picture's brightness by more than 1.1% of full scale. Around the change itself (its box, with as much again on every side) the plan's limit is 2%. Two exceed it: the open door (3.4%, which the plan allows) and the murder (2.3%). The blind was at 3.1% and was redrawn.

- Text contrast: 4.6 to 1 or better everywhere (needs 4.5).
- Camera light: must be checked by eye on the laptop.

## Player results

None yet. The plan asks for at least five adults who do not know the story. Record every result here, including the poor ones.

| Player | Light | Glasses | Finished | Beats missed of 14 | Hidden / edge / open / unknown | Explained it in a sentence |
|---|---|---|---|---|---|---|
