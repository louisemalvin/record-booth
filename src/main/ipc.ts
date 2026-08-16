import { dialog, ipcMain } from 'electron';
import type { BrowserWindow } from 'electron';
import { IPC_CHANNELS } from '../shared/ipc-channels';
import type {
  AppSettings,
  FinalizeRecordingFileRequest,
  StartRecordingFileRequest
} from '../shared/types';
import { enterKiosk } from './kiosk';
import { validateOutputDirectory } from './output-directory';
import { RecordingStore } from './recording-store';
import { SettingsStore } from './settings-store';

interface IpcServices {
  settingsStore: SettingsStore;
  recordingStore: RecordingStore;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseStartRecordingFileRequest(value: unknown): StartRecordingFileRequest {
  if (typeof value !== 'object' || value === null) {
    throw new Error('The recording start request was invalid.');
  }

  const candidate = value as Partial<StartRecordingFileRequest>;

  if (!isNonEmptyString(candidate.mimeType) || !isNonEmptyString(candidate.startedAt)) {
    throw new Error('The recording start request was invalid.');
  }

  return { mimeType: candidate.mimeType, startedAt: candidate.startedAt };
}

function parseFinalizeRecordingFileRequest(value: unknown): FinalizeRecordingFileRequest {
  if (typeof value !== 'object' || value === null) {
    throw new Error('The recording finalization request was invalid.');
  }

  const candidate = value as Partial<FinalizeRecordingFileRequest>;

  if (
    !isNonEmptyString(candidate.sessionId) ||
    typeof candidate.durationMs !== 'number' ||
    !Number.isFinite(candidate.durationMs) ||
    candidate.durationMs < 0 ||
    (candidate.completion !== 'complete' && candidate.completion !== 'incomplete')
  ) {
    throw new Error('The recording finalization request was invalid.');
  }

  return {
    sessionId: candidate.sessionId,
    durationMs: candidate.durationMs,
    completion: candidate.completion
  };
}

function parseChunkData(value: unknown): ArrayBuffer {
  if (value instanceof ArrayBuffer && value.byteLength > 0) {
    return value;
  }

  if (ArrayBuffer.isView(value) && value.byteLength > 0) {
    const bytes = new Uint8Array(value.byteLength);
    bytes.set(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    return bytes.buffer;
  }

  throw new Error('The recording chunk was invalid or empty.');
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

  ipcMain.handle(IPC_CHANNELS.startRecordingFile, async (_event, rawRequest: unknown) => {
    const request = parseStartRecordingFileRequest(rawRequest);
    if (!currentSettings) {
      currentSettings = await services.settingsStore.load();
    }

    return services.recordingStore.startRecordingFile(request, currentSettings.outputDirectory);
  });

  ipcMain.handle(
    IPC_CHANNELS.appendRecordingChunk,
    async (_event, rawSessionId: unknown, rawSequence: unknown, rawData: unknown) => {
      if (
        !isNonEmptyString(rawSessionId) ||
        typeof rawSequence !== 'number' ||
        !Number.isInteger(rawSequence) ||
        rawSequence < 0
      ) {
        throw new Error('The recording chunk request was invalid.');
      }

      await services.recordingStore.appendRecordingChunk(
        rawSessionId,
        rawSequence,
        parseChunkData(rawData)
      );
    }
  );

  ipcMain.handle(IPC_CHANNELS.finalizeRecordingFile, async (_event, rawRequest: unknown) => {
    return services.recordingStore.finalizeRecordingFile(
      parseFinalizeRecordingFileRequest(rawRequest)
    );
  });

  ipcMain.handle(IPC_CHANNELS.abandonRecordingFile, async (_event, rawSessionId: unknown) => {
    if (!isNonEmptyString(rawSessionId)) {
      throw new Error('The recording session ID is invalid.');
    }

    await services.recordingStore.abandonRecordingFile(rawSessionId);
  });

  ipcMain.handle(IPC_CHANNELS.recoverIncompleteRecordings, async () => {
    if (!currentSettings) {
      currentSettings = await services.settingsStore.load();
    }

    return services.recordingStore.recoverIncompleteRecordings(currentSettings.outputDirectory);
  });

  ipcMain.handle(IPC_CHANNELS.enterKiosk, async () => {
    enterKiosk(requireMainWindow());
  });
}
