# Privacy

Eyewitless is a game that watches your eyelids through a webcam. This page says what happens to that information. It describes version 1.0.0 with SmartSpectra SDK 3.5.0, and was checked against Presage's published policies on 23 December 2026.

## The web demo, and playing without a camera

No camera is used and nothing is sent anywhere. The game stores one setting, whether sound is off, in your browser.

## Playing with the camera (desktop game)

**Consent.** The camera stays off until you tick two boxes and press "Turn on the camera". You must be 18 or over. Press Escape at any time to turn it off. The camera is also turned off when the story ends.

**What the game reads.** About 30 times a second it gets the positions of points on your face from Presage's SDK. It turns them into three numbers: how open your eyes are, roughly which way you are looking, and when. The points are then thrown away. It also gets the SDK's own "blinking" flag.

**Where that is kept.** In memory, until you leave. It is written to a file only if you press "Save my session". That file holds eyelid numbers, timings and your quiz answers. It holds no picture and no name. "Delete now" clears the memory at once.

**What is saved on your computer.** Whether sound is off; the measured delay of your screen and camera, if you ran the timing check; and your Presage key, only if you tick "Remember it". The key is encrypted with Windows' own protection for your account. "Forget key" deletes it.

**What we receive.** Nothing. The game has no server, no accounts and no analytics.

## What Presage receives

The game uses Presage's SDK with your own Presage account. According to [Presage's privacy policy](https://presagetech.com/legal/privacy-policy):

- Camera images, and data computed from them such as facial landmark positions, are processed on your device and are not sent to Presage.
- To check your key, deliver its models and bill you, the SDK sends your credentials, hashed device identifiers, SDK version and usage records. Presage's servers also see your IP address.
- During each session the SDK sends Presage the **measurements** it derives, such as heart rate and breathing rate, with session details. Presage sends these to its AI provider, Anthropic, to generate "Insights". Presage says neither developers nor users can turn this off.

We ask the SDK for facial landmarks and blinking only. We never ask for pulse, breathing or expression, and never use Insights. We have not inspected the SDK's network traffic, so we cannot tell you that no other measurement is ever sent.

We turn SDK telemetry off. Presage says that does not turn off sign-in, model delivery or Insights.

Presage keeps Insights data while the account is open, and usage records for up to 365 days, in the United States. Ask Presage to see or delete what it holds.

## What this is not

This is not a medical device, an eye test, a memory test or a lie detector. Your result is a score for a quiz about a drawing. Do not use it to judge anybody's truthfulness, credibility or fitness as a witness.

## Questions

Open an issue in the repository. Do not put personal information in it.
