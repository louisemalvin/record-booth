import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc-channels';
import type {
  AppSettings,
  BoothAPI,
  FinalizeRecordingFileRequest,
  StartRecordingFileRequest
} from '../shared/types';

const boothApi: BoothAPI = {
  loadSettings: () => ipcRenderer.invoke(IPC_CHANNELS.loadSettings),
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke(IPC_CHANNELS.saveSettings, settings),
  chooseOutputDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.chooseOutputDirectory),
  validateOutputDirectory: (directory: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.validateOutputDirectory, directory),
  startRecordingFile: (request: StartRecordingFileRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.startRecordingFile, request),
  appendRecordingChunk: (sessionId: string, sequence: number, data: ArrayBuffer) =>
    ipcRenderer.invoke(IPC_CHANNELS.appendRecordingChunk, sessionId, sequence, data),
  finalizeRecordingFile: (request: FinalizeRecordingFileRequest) =>
    ipcRenderer.invoke(IPC_CHANNELS.finalizeRecordingFile, request),
  abandonRecordingFile: (sessionId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.abandonRecordingFile, sessionId),
  recoverIncompleteRecordings: () =>
    ipcRenderer.invoke(IPC_CHANNELS.recoverIncompleteRecordings),
  enterKiosk: () => ipcRenderer.invoke(IPC_CHANNELS.enterKiosk),
};

contextBridge.exposeInMainWorld('booth', boothApi);
