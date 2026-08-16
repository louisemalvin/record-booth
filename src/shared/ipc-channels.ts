export const IPC_CHANNELS = {
  loadSettings: 'booth:load-settings',
  saveSettings: 'booth:save-settings',
  chooseOutputDirectory: 'booth:choose-output-directory',
  validateOutputDirectory: 'booth:validate-output-directory',
  startRecordingFile: 'booth:start-recording-file',
  appendRecordingChunk: 'booth:append-recording-chunk',
  finalizeRecordingFile: 'booth:finalize-recording-file',
  abandonRecordingFile: 'booth:abandon-recording-file',
  recoverIncompleteRecordings: 'booth:recover-incomplete-recordings',
  enterKiosk: 'booth:enter-kiosk',
} as const;
