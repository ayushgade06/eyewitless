# Eyewitless

**A murder happens right in front of you. You'll miss it, because it only happens when you blink.**

![The dining car of the Ghats Mail: a violinist, a jeweller, a steward, a physician and a botanist](docs/images/carriage.png)

You sit across from five passengers in the dining car of a night train from Mumbai to Pune, in 1958. Nothing moves. But each time you blink, something has changed: a glove is off, two teacups have traded places, a man is dead. Then an inspector asks what you saw, and how sure you are.

Afterwards the game shows you what happened behind your own eyelids, blink by blink, with the measurements. When it was late and your eyes were already open, it says so.

<!-- status -->
> **Status.** The game is complete and tested with synthetic signals, a simulated eyelid and the real SDK's start-up. **It has not yet been measured on a real person's blinks.** The program that does that is included (`npm run bench`), and its result belongs in [DECISIONS.md](DECISIONS.md).
<!-- /status -->

## Play

**With your eyes, on Windows.** You need [Node.js](https://nodejs.org) 22.18 or later, a webcam, and a [Presage key](https://physiology.presagetech.com/).

```
git clone https://github.com/ayushgade06/eyewitless.git
cd eyewitless
npm install
npm start
```

The first start also downloads Electron. The game asks for your key and your permission before it turns on the camera. Choose "Play without a camera" if you have neither.

**In a browser, without a camera.** [Play the demo](https://ayushgade06.github.io/eyewitless/), or run `npm run web` and open http://127.0.0.1:5178. Press Space, or tap, to close a drawn eyelid. This version has no SDK and reads no signal, and a label says so the whole time.

## The problem

In 2000, O'Regan, Deubel, Clark and Rensink showed that people often miss large changes in a picture if the change arrives during a blink, even when they are looking at the right place. It is hard to believe until it happens to you. Eyewitless lets it happen to you, and then shows you the proof.

## What is new here

- **The change waits for your eyelids.** The game does not react after a blink. It has the next picture ready, sees the lids start to fall, and draws while they are shut.
- **It checks itself.** After the scene, every change is compared with the eyelid readings around it and stamped Hidden, At the edge, Your eyes were open, or Couldn't tell. The player sees all four.
- **There is a fair test.** In the Eye Test, twelve things in a cabinet change. Half change in a blink and half in front of open eyes. You get both counts, and your false alarms.

I found no other webcam game that does this. [BlinkArt](https://doi.org/10.1145/3798063.3837172) (2026) changes pictures during blinks, and other games use a blink as a button. [Credits](THIRD_PARTY.md).

![A blink replayed: the eyelid closing over the scene, the change circled, and the eyelid's position over time](docs/images/replay.png)

## How SmartSpectra is used

| Signal | Job |
|---|---|
| `FACE_LANDMARKS`, 478 points about 30 times a second | How open each eye is: starts every change, draws the replay, and audits the timing. Also roughly where you look, to pick small changes on the other side |
| `BLINKING` | An independent check. We record how often it agrees with us |
| `validationStatus` | If you leave, or somebody else leans in, a blind comes down and the story waits |

We do not ask for pulse, breathing or expression, because the game has no use for them. All SDK code is in [`src/signals/presage.ts`](src/signals/presage.ts).

## What is in it

Consent before camera · a seat check with one hint at a time · 25-second calibration to your eyes · 14 story changes and 10 quiet ones · eight questions with three levels of certainty · a slow replay of every blink · the Eye Test · slow-blink mode for people who rarely blink · play without a camera · save or delete your session · keyboard, touch and reduced-motion support · sound made entirely in code.

## Built with

TypeScript, Electron, the SmartSpectra Node SDK, Canvas and Web Audio. No UI framework, no server, no database, no AI service. How the pieces fit: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Settings

None are required. `.env.example` lists two optional ones: `SMARTSPECTRA_API_KEY` for development, and `EYEWITLESS_REPO` for the web demo's link.

## Test and publish

`npm run check` runs the type check, unit tests and both builds. `npm run test:e2e` plays whole games in a browser and in the desktop app. See [docs/TESTING.md](docs/TESTING.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Limits

- The timing has been tried on very few people, if any. The status note above says exactly how far it got.
- Some changes will arrive late and be visible. A webcam gives about 30 readings a second, and a blink is short. The game counts these and shows them.
- Some people will notice changes anyway. That is part of the point of the Eye Test.
- Camera play was built and tried on Windows only. It needs the internet, and uses your Presage credits.
- It is a visual game and does not work for blind players. People whose eyes blink differently can use the simulated eyelid.
- One case. Once you know who did it, you know.

## Privacy

No picture of you is saved or sent. Presage does receive some information when you use the camera: [PRIVACY.md](PRIVACY.md) says what. Camera play is for adults only: [TERMS.md](TERMS.md).

This is a game. It is not a test of eyesight, memory or honesty.

## Licence

[MIT](LICENSE) for the code and drawings. The SmartSpectra SDK and the fonts have their own licences: [THIRD_PARTY.md](THIRD_PARTY.md).
