import { app, BrowserWindow, ipcMain, safeStorage, session, shell, type IpcMainInvokeEvent } from 'electron';
import { bindSmartSpectraIpc } from '@smartspectra/node-sdk/main';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { redact } from '../signals/hints.ts';
import { cleanKey, mayOpen, mayUse } from './security.ts';

app.setName('Eyewitless');
if (!app.isPackaged && existsSync('.env')) process.loadEnvFile('.env');

const PAGE = join(__dirname, 'index.html');
const PAGE_URL = pathToFileURL(PAGE).href;
const BENCH = process.argv.includes('--bench');
const keyFile = () => join(app.getPath('userData'), 'presage-key.bin');

let memoryKey: string | null = cleanKey(process.env.SMARTSPECTRA_API_KEY);
let win: BrowserWindow | null = null;

function readKey(): string | null {
  if (memoryKey) return memoryKey;
  try {
    if (safeStorage.isEncryptionAvailable() && existsSync(keyFile())) memoryKey = cleanKey(safeStorage.decryptString(readFileSync(keyFile())));
  } catch { rmSync(keyFile(), { force: true }); } // written by another Windows account, or damaged
  return memoryKey;
}

function handle<T>(channel: string, fn: (arg: unknown) => T): void {
  ipcMain.handle(channel, (e: IpcMainInvokeEvent, arg: unknown) => {
    if (!win || e.sender !== win.webContents || e.senderFrame !== win.webContents.mainFrame) throw new Error('Refused.');
    return fn(arg);
  });
}

handle('key:status', () => ({ present: readKey() !== null, persisted: existsSync(keyFile()) }));
handle('key:save', (arg) => {
  const { key, remember } = (typeof arg === 'object' && arg !== null ? arg : {}) as { key?: unknown; remember?: unknown };
  const clean = cleanKey(key);
  if (!clean) return { ok: false, error: 'EMPTY' };
  memoryKey = clean;
  if (remember !== true) return { ok: true, persisted: false };
  if (!safeStorage.isEncryptionAvailable()) return { ok: true, persisted: false, error: 'NO_ENCRYPTION' };
  writeFileSync(keyFile(), safeStorage.encryptString(clean), { mode: 0o600 });
  return { ok: true, persisted: true };
});
handle('key:use', () => {
  const key = readKey();
  if (!key) throw new Error('MISSING');
  return key;
});
handle('key:clear', () => { memoryKey = null; rmSync(keyFile(), { force: true }); return { ok: true }; });
handle('app:closed', () => { win?.destroy(); });

function createWindow(): void {
  win = new BrowserWindow({
    width: 1440, height: 860, minWidth: 1100, minHeight: 700,
    backgroundColor: '#1b1420', autoHideMenuBar: true, show: false, title: 'Eyewitless',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.removeMenu();
  bindSmartSpectraIpc(win, {
    logger: (level, msg) => { if (level !== 'info') console.error(`[smartspectra] ${redact(msg, memoryKey ?? '')}`); },
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { if (mayOpen(url)) void shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e) => e.preventDefault());
  wc.on('before-input-event', (_e, input) => { if (input.type === 'keyDown' && input.key === 'F11') win?.setFullScreen(!win.isFullScreen()); });
  win.once('ready-to-show', () => { win?.maximize(); win?.show(); });

  // Let the page stop the camera and the SDK before the window goes.
  let closing = false;
  win.on('close', (e) => {
    if (closing || wc.isCrashed()) return;
    closing = true;
    e.preventDefault();
    wc.send('app:closing');
    setTimeout(() => win?.destroy(), 6000).unref();
  });
  win.on('closed', () => { win = null; });
  void win.loadFile(PAGE, BENCH ? { hash: 'bench' } : {});
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { win?.restore(); win?.focus(); });
  void app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((wc, permission, done, details) => {
      const media = details as { mediaTypes?: string[]; requestingUrl?: string };
      done(wc === win?.webContents && mayUse(permission, media.mediaTypes, media.requestingUrl ?? wc.getURL(), PAGE_URL));
    });
    // Chromium also asks synchronously. Same rule: video, our page, nothing else.
    session.defaultSession.setPermissionCheckHandler((_wc, permission, origin, details) =>
      permission === 'media' && details.mediaType !== 'audio' && origin.startsWith('file://'));
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
