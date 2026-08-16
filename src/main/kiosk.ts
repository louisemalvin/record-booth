import type { BrowserWindow } from 'electron';

export function enterKiosk(mainWindow: BrowserWindow): void {
  mainWindow.setMenu(null);
  mainWindow.setMenuBarVisibility(false);
  mainWindow.setKiosk(true);
  mainWindow.focus();
}
