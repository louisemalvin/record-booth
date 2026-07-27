import { app, BrowserWindow, Menu } from 'electron';
import path from 'node:path';
import { IPC_CHANNELS } from '../shared/ipc-channels';
import { isOrganiserExitShortcut, exitKiosk } from './kiosk';
import { registerIpcHandlers } from './ipc';
import { RecordingStore } from './recording-store';
import { SettingsStore } from './settings-store';

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;
declare const MAIN_WINDOW_VITE_NAME: string;

const isDevelopment = !app.isPackaged;
let mainWindow: BrowserWindow | null = null;

const settingsStore = new SettingsStore();
const recordingStore = new RecordingStore((message) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(IPC_CHANNELS.saveError, message);
  }
});

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: isDevelopment
    }
  });

  window.once('ready-to-show', () => {
    window.show();
  });

  window.webContents.on('before-input-event', (event, input) => {
    if (isOrganiserExitShortcut(input)) {
      event.preventDefault();
      exitKiosk(window);
      window.webContents.send(IPC_CHANNELS.exitKioskRequested);
    }
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }

  return window;
}

async function startApplication(): Promise<void> {
  await app.whenReady();
  Menu.setApplicationMenu(null);
  mainWindow = createWindow();
  registerIpcHandlers(() => mainWindow, { settingsStore, recordingStore });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
}

void startApplication();

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
