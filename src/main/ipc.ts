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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function withIpcLogging<T>(operation: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    console.error(`IPC ${operation} failed: ${errorMessage(error)}`, error);
    throw error;
  }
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

  ipcMain.handle(IPC_CHANNELS.loadSettings, () =>
    withIpcLogging(IPC_CHANNELS.loadSettings, async () => {
      currentSettings = await services.settingsStore.load();
      return currentSettings;
    })
  );

  ipcMain.handle(IPC_CHANNELS.saveSettings, (_event, settings: AppSettings) =>
    withIpcLogging(IPC_CHANNELS.saveSettings, async () => {
      currentSettings = await services.settingsStore.save(settings);
    })
  );

  ipcMain.handle(IPC_CHANNELS.chooseOutputDirectory, () =>
    withIpcLogging(IPC_CHANNELS.chooseOutputDirectory, async () => {
      const result = await dialog.showOpenDialog(requireMainWindow(), {
        properties: ['openDirectory', 'createDirectory']
      });

      return result.canceled ? null : result.filePaths[0] ?? null;
    })
  );

  ipcMain.handle(IPC_CHANNELS.validateOutputDirectory, (_event, directory: string) =>
    withIpcLogging(IPC_CHANNELS.validateOutputDirectory, () =>
      Promise.resolve(validateOutputDirectory(directory))
    )
  );

  ipcMain.handle(IPC_CHANNELS.startRecordingFile, (_event, rawRequest: unknown) =>
    withIpcLogging(IPC_CHANNELS.startRecordingFile, async () => {
      const request = parseStartRecordingFileRequest(rawRequest);
      if (!currentSettings) {
        currentSettings = await services.settingsStore.load();
      }

      return services.recordingStore.startRecordingFile(request, currentSettings.outputDirectory);
    })
  );

  ipcMain.handle(
    IPC_CHANNELS.appendRecordingChunk,
    (_event, rawSessionId: unknown, rawSequence: unknown, rawData: unknown) =>
      withIpcLogging(IPC_CHANNELS.appendRecordingChunk, async () => {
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
      })
  );

  ipcMain.handle(IPC_CHANNELS.finalizeRecordingFile, (_event, rawRequest: unknown) =>
    withIpcLogging(IPC_CHANNELS.finalizeRecordingFile, () =>
      services.recordingStore.finalizeRecordingFile(parseFinalizeRecordingFileRequest(rawRequest))
    )
  );

  ipcMain.handle(IPC_CHANNELS.abandonRecordingFile, (_event, rawSessionId: unknown) =>
    withIpcLogging(IPC_CHANNELS.abandonRecordingFile, async () => {
      if (!isNonEmptyString(rawSessionId)) {
        throw new Error('The recording session ID is invalid.');
      }

      await services.recordingStore.abandonRecordingFile(rawSessionId);
    })
  );

  ipcMain.handle(IPC_CHANNELS.recoverIncompleteRecordings, () =>
    withIpcLogging(IPC_CHANNELS.recoverIncompleteRecordings, async () => {
      if (!currentSettings) {
        currentSettings = await services.settingsStore.load();
      }

      return services.recordingStore.recoverIncompleteRecordings(currentSettings.outputDirectory);
    })
  );

  ipcMain.handle(IPC_CHANNELS.enterKiosk, () =>
    withIpcLogging(IPC_CHANNELS.enterKiosk, async () => {
      enterKiosk(requireMainWindow());
    })
  );
}
