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

<!-- soak -->

- Text contrast: 4.6 to 1 or better everywhere (needs 4.5).
- Camera light: must be checked by eye on the laptop.

## Player results

None yet. The plan asks for at least five adults who do not know the story. Record every result here, including the poor ones.

| Player | Light | Glasses | Finished | Beats missed of 14 | Hidden / edge / open / unknown | Explained it in a sentence |
|---|---|---|---|---|---|---|
