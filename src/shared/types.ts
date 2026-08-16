export type AppState =
  | 'setup'
  | 'idle'
  | 'ready'
  | 'recording'
  | 'wrapping'
  | 'end'
  | 'error';

export interface AppSettings {
  videoDeviceId: string;
  audioDeviceId: string;
  outputDirectory: string;
  maximumDurationSeconds: number;
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
  microphoneGainDb: number;
}

export type RecordingCompletionKind = 'complete' | 'incomplete';

export interface StartRecordingFileRequest {
  mimeType: string;
  startedAt: string;
}

export interface StartRecordingFileResult {
  sessionId: string;
}

export interface FinalizeRecordingFileRequest {
  sessionId: string;
  durationMs: number;
  completion: RecordingCompletionKind;
}

export interface FinalizeRecordingFileResult {
  filename: string;
}

export interface RecoverIncompleteRecordingsResult {
  recoveredCount: number;
  deletedEmptyCount: number;
}

export interface DirectoryValidationResult {
  valid: boolean;
  error?: string;
}

export interface BoothAPI {
  loadSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  chooseOutputDirectory(): Promise<string | null>;
  validateOutputDirectory(directory: string): Promise<DirectoryValidationResult>;
  startRecordingFile(
    request: StartRecordingFileRequest
  ): Promise<StartRecordingFileResult>;
  appendRecordingChunk(sessionId: string, sequence: number, data: ArrayBuffer): Promise<void>;
  finalizeRecordingFile(
    request: FinalizeRecordingFileRequest
  ): Promise<FinalizeRecordingFileResult>;
  abandonRecordingFile(sessionId: string): Promise<void>;
  recoverIncompleteRecordings(): Promise<RecoverIncompleteRecordingsResult>;
  enterKiosk(): Promise<void>;
}
