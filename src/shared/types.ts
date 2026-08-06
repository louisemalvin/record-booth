export type AppState =
  | 'setup'
  | 'idle'
  | 'ready'
  | 'recording'
  | 'saving'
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

export interface RecordingPayload {
  data: ArrayBuffer;
  mimeType: string;
  startedAt: string;
  durationMs: number;
}

export interface SaveRecordingResult {
  accepted: boolean;
  filename?: string;
  error?: string;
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
  saveRecording(recording: RecordingPayload): Promise<SaveRecordingResult>;
  retryFailedRecordings(directory: string): Promise<SaveRecordingResult[]>;
  enterKiosk(): Promise<void>;
  exitKiosk(): Promise<void>;
  onExitKioskRequested(callback: () => void): () => void;
  onSaveError(callback: (message: string) => void): () => void;
}
