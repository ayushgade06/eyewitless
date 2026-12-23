import type { DesktopBridge } from './main/preload.ts';
import { PresageSource } from './signals/presage.ts';
import { App } from './ui/app.ts';
import { bench } from './ui/bench.ts';
import { consent } from './ui/consent.ts';
import { title } from './ui/title.ts';

const bridge = (window as unknown as { eyewitless: DesktopBridge }).eyewitless;
const app = new App(document.getElementById('app')!, {
  sdkVersion: PresageSource.sdkVersion,
  bridge,
  source: () => new PresageSource(() => bridge.keyUse()),
});
const testing = location.hash === '#bench';
if (testing) { app.bench = true; app.after = bench; }
void app.boot(title, testing ? consent : title);
