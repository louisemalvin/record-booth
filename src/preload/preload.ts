import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc-channels';
import type { AppSettings, BoothAPI, RecordingPayload } from '../shared/types';

const boothApi: BoothAPI = {
  loadSettings: () => ipcRenderer.invoke(IPC_CHANNELS.loadSettings),
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke(IPC_CHANNELS.saveSettings, settings),
  chooseOutputDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.chooseOutputDirectory),
  validateOutputDirectory: (directory: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.validateOutputDirectory, directory),
  saveRecording: (recording: RecordingPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.saveRecording, recording),
  retryFailedRecordings: (directory: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.retryFailedRecordings, directory),
  enterKiosk: () => ipcRenderer.invoke(IPC_CHANNELS.enterKiosk),
  exitKiosk: () => ipcRenderer.invoke(IPC_CHANNELS.exitKiosk),
  onExitKioskRequested: (callback: () => void) => {
    const listener = (): void => callback();
    ipcRenderer.on(IPC_CHANNELS.exitKioskRequested, listener);

    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.exitKioskRequested, listener);
    };
  },
  onSaveError: (callback: (message: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, message: string): void => callback(message);
    ipcRenderer.on(IPC_CHANNELS.saveError, listener);

    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.saveError, listener);
    };
  }
};

contextBridge.exposeInMainWorld('booth', boothApi);
