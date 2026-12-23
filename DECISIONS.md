# Decisions

What we chose, why, and what is still open. Newest at the top of each group.

## Open: does it work on a real eye?

**M1, the timing gate: PENDING.** Nobody has run it yet. It needs a Presage key, a webcam and a real face, and none of those can be faked. Until it is run, the claim "the change lands inside a real blink" is a design supported by arithmetic and synthetic signals, not a result.

| Step | Status |
|---|---|
| Bench program written (`npm run bench`) | Done |
| Bench counted 40 blinks and reported, driven by a made-up eye | Done, automatic test |
| Real SDK loads, takes camera frames, contacts Presage, reports a refused key | Done, with Chromium's fake camera |
| Verdict on a real person | **Not run** |

How to read the verdict: `src/blink/gate.ts`. PASS keeps natural blinks. SHUTTER makes slow, deliberate blinks the default. FAIL means the idea does not work on this hardware and should not be entered as it is.

Every threshold in `src/blink/tuning.ts` is a starting value from published blink timings. None has been tuned on a person.

## The signal

- **Eye openness from landmarks, not the `BLINKING` flag.** The flag arrives too late and is reported to miss long closures. We still log it and report how often it agrees.
- **The SDK's `checkDeviceReadiness()` is not used.** In 3.5.0 it exists only for the native-camera path in the main process, which would compete with the browser camera for the same device. The seat check measures the real rate of incoming landmarks instead, and will not go on below 25 a second.
- **SDK timestamps carry a hidden constant error.** The renderer SDK turns camera media time into clock time once, using the moment it read its first frame. If that frame was old, every timestamp in the session is late by the same amount. `PresageSource.clockBiasMs()` measures this by reading the camera directly for about 45 frames. It depends on a private field of the SDK, so it returns null if the field moves, and the game then says its timing is not measured.
- **Blocking and advisory hints.** SDK validation codes such as "no face", "two faces" and "too dark" freeze the game. "Chest not visible" does not, because we do not measure breathing.
- **A refused key is reported by the SDK only after frames start to flow.** So the seat check also speaks up after 12 seconds of silence and offers "Change the key".
- **A camera that is unplugged ends the session with a message.** The SDK itself says nothing in that case.

## Privacy

- **The consent screen says that Presage receives measurements.** Presage's policy (read 23 December 2026) says the SDK sends derived measurements to Presage and its AI provider in every session and that this cannot be turned off, and its terms (30.1b) require apps to tell people. The plan's draft wording left this out. We request only landmarks and blinking.
- **Telemetry is off.**
- **No AI service is used by the game.** Story, drawings, sound and questions are fixed.

## The game

- **Drawings are code, not SVG files.** Each layer has named states ("closed", "open") in `src/cases/ghats-mail/art.ts`. The validator can then check that every change in the case refers to art that exists.
- **The clock ticks once a second, not once per change.** The plan suggested a tick on every change. That would tell the player that something had just happened.
- **The menu card is on the botanist's side.** On the left it hid the dead man's face.
- **Simulated sessions cannot be replayed as a "recorded witness".** Only saved sessions from real blinks can. A drawn eyelid is nobody's testimony.
- **Reduced motion:** the drawn eyelid fades instead of sweeping, and the replay becomes still pictures with a "Show before" button.
- **Gaze is used only for quiet changes, and only in thirds.** It is unverified on a real person, and the story does not depend on it.
- **Schedule:** the plan's real-deadline version (section 21.2), with all 14 beats kept.

- **The Eye Test has its own session.** A new camera session has a new clock and a new calibration, so its readings must not mix with the story's.
- **Late data is reported after calibration.** The engine refuses readings older than 90 ms. If this computer's readings are usually older, the game says so and offers to go on. If nothing gets through for six minutes, the night ends in the dark.

## Review

An independent review on 23 December 2026 found twelve faults. All are fixed. The worst: the camera could come back on if the player left while the last camera session was still shutting down, and an opened session could reach the camera without the consent screen. Both now have automatic tests.

## Tools

- `playwright-core` is a development dependency, for browser and desktop tests. It drives Edge or Chrome already on the computer and downloads nothing.
- `@fontsource/yatra-one` and `@fontsource/mukta` supply the fonts. Yatra One is modelled on the painted signs of Mumbai's railway, which suits the train.
- No UI framework. The screens are small functions that return an element.
