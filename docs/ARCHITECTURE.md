# How it works

```mermaid
flowchart LR
  cam[Webcam] --> sdk[SmartSpectra SDK]
  sdk -->|478 face points, 30 a second| pres[signals/presage.ts]
  key[Space bar or tap] --> sim[signals/simulated.ts]
  file[Saved session] --> rec[signals/recording.ts]
  pres & sim & rec -->|eye samples| eng[blink/engine.ts]
  eng -->|the lids are closing: now| stage[scene/compositor.ts]
  stage -->|time it was drawn| log[session log]
  pres -->|every sample| log
  log --> aud[blink/audit.ts]
  aud --> rep[Behind your eyelids]
```

The same engine runs for all three sources. A label on screen always says which one is in use.

## One blink, step by step

1. The next picture is composed off screen while the eyes are open.
2. The SDK sends face points. `openness.ts` turns the points around each eye into one number, where 1 is this player's open eye and 0 is their closed eye.
3. `engine.ts` watches for a fast fall. A slow fall is somebody looking down, and does not count.
4. If the newest reading is less than 90 ms old and the lids are still going down or shut, the engine says "commit". Otherwise it logs why not, and the story waits.
5. The stage draws the waiting picture with one draw call and notes the time.
6. After the scene, `audit.ts` finds how open the eyes were at that moment from all the readings, including those that arrived later. The result is Hidden, At the edge, Your eyes were open, or Couldn't tell. The player sees whichever it is.

Step 6 matters most. Step 4 is a prediction made in a hurry, and step 6 checks it. The game never assumes that it succeeded.

## Time

Three clocks have to agree: the page, the camera and the screen. The audit looks up openness at

```
time drawn + screen delay + camera delay
```

`npm run bench` measures that sum. It switches the screen between black and white 20 times and watches for the light to reach the camera. The result is stored on the computer. At the start of each session it is corrected for a constant error in the SDK's timestamps, described in [DECISIONS.md](../DECISIONS.md). If the bench has not been run, both delays count as zero and the replay says that they have not been measured.

## Files

| Folder | What it does | Knows about |
|---|---|---|
| `src/blink` | Openness, calibration, engine, audit, gate verdict | Nothing but numbers |
| `src/signals` | Live, simulated and recorded sources behind one interface | Only `presage.ts` touches the SDK |
| `src/scene` | Case rules, questions, Eye Test rules, drawing | Canvas |
| `src/cases` | The story as data, and the drawings as code | |
| `src/ui` | Screens, sound, eyelids, styles | Everything above |
| `src/main` | Window, permissions, key storage | Electron |
| `src/renderer.ts`, `src/web/main.ts` | The two ways to start | Only `renderer.ts` includes the live source |

## Security

- The page runs in a sandbox with context isolation and no Node access. Its content policy allows no network requests.
- Only video may be captured, and only by our own page. Audio is refused.
- The key goes from the main process to the SDK. It is saved only on request, encrypted with Windows' protection, and is removed from every message before it is shown or logged.
- Saved session files are checked field by field before use.
- `build.mjs` fails if the web demo contains the SDK, the live source, a camera call or anything that looks like a key.
