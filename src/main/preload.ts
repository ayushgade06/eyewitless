import '@smartspectra/node-sdk/preload';
import { contextBridge, ipcRenderer } from 'electron';

export interface KeyResult { ok: boolean; persisted?: boolean; error?: 'EMPTY' | 'NO_ENCRYPTION' }
export interface DesktopBridge {
  keyStatus(): Promise<{ present: boolean; persisted: boolean }>;
  keySave(key: string, remember: boolean): Promise<KeyResult>;
  keyUse(): Promise<string>;
  keyClear(): Promise<{ ok: boolean }>;
  onClosing(fn: () => void): void;
  closed(): Promise<void>;
}

const bridge: DesktopBridge = {
  keyStatus: () => ipcRenderer.invoke('key:status'),
  keySave: (key, remember) => ipcRenderer.invoke('key:save', { key, remember }),
  keyUse: () => ipcRenderer.invoke('key:use'),
  keyClear: () => ipcRenderer.invoke('key:clear'),
  onClosing: (fn) => { ipcRenderer.on('app:closing', () => fn()); },
  closed: () => ipcRenderer.invoke('app:closed'),
};
contextBridge.exposeInMainWorld('eyewitless', bridge);
