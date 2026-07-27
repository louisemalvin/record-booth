import type { BrowserWindow } from 'electron';

export const ORGANISER_EXIT_SHORTCUT = 'Ctrl+Shift+Alt+Q';

export interface BeforeInputDetails {
  type: string;
  key: string;
  control: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
}

export function isOrganiserExitShortcut(input: BeforeInputDetails): boolean {
  return (
    input.type === 'keyDown' &&
    input.key.toLowerCase() === 'q' &&
    input.control &&
    input.shift &&
    input.alt &&
    !input.meta
  );
}

export function enterKiosk(mainWindow: BrowserWindow): void {
  mainWindow.setMenu(null);
  mainWindow.setMenuBarVisibility(false);
  mainWindow.setKiosk(true);
  mainWindow.focus();
}

export function exitKiosk(mainWindow: BrowserWindow): void {
  mainWindow.setKiosk(false);
  mainWindow.setMenu(null);
  mainWindow.setMenuBarVisibility(false);
  mainWindow.focus();
}
