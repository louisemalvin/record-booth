import { dialog, ipcMain } from 'electron';
import type { BrowserWindow } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc-channels';
import type { AppSettings, RecordingPayload } from '../shared/types';
import { enterKiosk, exitKiosk } from './kiosk';
import { validateOutputDirectory } from './output-directory';
import { RecordingStore } from './recording-store';
import { SettingsStore } from './settings-store';

interface IpcServices {
  settingsStore: SettingsStore;
  recordingStore: RecordingStore;
}

function isArrayBufferLike(value: unknown): value is ArrayBuffer | Uint8Array {
  return value instanceof ArrayBuffer || ArrayBuffer.isView(value);
}

function parseRecordingPayload(value: unknown): RecordingPayload | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const candidate = value as Partial<RecordingPayload>;

  if (
    !isArrayBufferLike(candidate.data) ||
    typeof candidate.mimeType !== 'string' ||
    typeof candidate.startedAt !== 'string' ||
    typeof candidate.durationMs !== 'number'
  ) {
    return null;
  }

  return candidate as RecordingPayload;
}

export function registerIpcHandlers(
  getMainWindow: () => BrowserWindow | null,
  services: IpcServices
): void {
  let currentSettings: AppSettings | undefined;

  const requireMainWindow = (): BrowserWindow => {
    const mainWindow = getMainWindow();

    if (!mainWindow || mainWindow.isDestroyed()) {
      throw new Error('The booth window is not available.');
    }

    return mainWindow;
  };

  ipcMain.handle(IPC_CHANNELS.loadSettings, async () => {
    currentSettings = await services.settingsStore.load();
    return currentSettings;
  });

  ipcMain.handle(IPC_CHANNELS.saveSettings, async (_event, settings: AppSettings) => {
    currentSettings = await services.settingsStore.save(settings);
  });

  ipcMain.handle(IPC_CHANNELS.chooseOutputDirectory, async () => {
    const result = await dialog.showOpenDialog(requireMainWindow(), {
      properties: ['openDirectory', 'createDirectory']
    });

    return result.canceled ? null : result.filePaths[0] ?? null;
  });

  ipcMain.handle(IPC_CHANNELS.validateOutputDirectory, async (_event, directory: string) => {
    return validateOutputDirectory(directory);
  });

  ipcMain.handle(IPC_CHANNELS.saveRecording, async (_event, rawRecording: unknown) => {
    const recording = parseRecordingPayload(rawRecording);

    if (!recording) {
      return { accepted: false, error: 'The recording payload was invalid.' };
    }

    if (!currentSettings) {
      currentSettings = await services.settingsStore.load();
    }

    return services.recordingStore.enqueue(recording, currentSettings.outputDirectory);
  });

  ipcMain.handle(IPC_CHANNELS.retryFailedRecordings, async (_event, directory: string) => {
    return services.recordingStore.retryFailed(directory);
  });

  ipcMain.handle(IPC_CHANNELS.enterKiosk, async () => {
    enterKiosk(requireMainWindow());
  });

  ipcMain.handle(IPC_CHANNELS.exitKiosk, async () => {
    exitKiosk(requireMainWindow());
  });
}
