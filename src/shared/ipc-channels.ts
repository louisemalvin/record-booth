export const IPC_CHANNELS = {
  loadSettings: 'booth:load-settings',
  saveSettings: 'booth:save-settings',
  chooseOutputDirectory: 'booth:choose-output-directory',
  validateOutputDirectory: 'booth:validate-output-directory',
  saveRecording: 'booth:save-recording',
  retryFailedRecordings: 'booth:retry-failed-recordings',
  enterKiosk: 'booth:enter-kiosk',
  exitKiosk: 'booth:exit-kiosk',
  exitKioskRequested: 'booth:exit-kiosk-requested',
  saveError: 'booth:save-error'
} as const;
