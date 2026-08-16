import { app } from 'electron';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { normalizeSettings } from '../shared/settings';
import type { AppSettings } from '../shared/types';

const SETTINGS_FILENAME = 'settings.json';

export class SettingsStore {
  private writeQueue: Promise<void> = Promise.resolve();

  getDefaultOutputDirectory(): string {
    return path.join(app.getPath('videos'), 'Wedding Message Booth');
  }

  private getSettingsPath(): string {
    return path.join(app.getPath('userData'), SETTINGS_FILENAME);
  }

  async load(): Promise<AppSettings> {
    const defaultOutputDirectory = this.getDefaultOutputDirectory();

    try {
      const raw = await readFile(this.getSettingsPath(), 'utf8');
      const parsed: unknown = JSON.parse(raw);

      if (typeof parsed !== 'object' || parsed === null) {
        return normalizeSettings(undefined, defaultOutputDirectory);
      }

      return normalizeSettings(parsed as Partial<AppSettings>, defaultOutputDirectory);
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : undefined;

      if (code === 'ENOENT') {
        try {
          await mkdir(defaultOutputDirectory, { recursive: true });
        } catch (createError) {
          console.error(
            `Could not create the fresh-install default output directory ${defaultOutputDirectory}.`,
            createError
          );
        }
      } else {
        console.warn('Could not load settings. Using defaults.', error);
      }

      return normalizeSettings(undefined, defaultOutputDirectory);
    }
  }

  async save(settings: AppSettings): Promise<AppSettings> {
    const normalized = normalizeSettings(settings, this.getDefaultOutputDirectory());
    const settingsPath = this.getSettingsPath();
    const temporaryPath = `${settingsPath}.tmp`;

    this.writeQueue = this.writeQueue
      .catch(() => undefined)
      .then(async () => {
        await mkdir(path.dirname(settingsPath), { recursive: true });
        await writeFile(temporaryPath, JSON.stringify(normalized, null, 2), 'utf8');
        await rename(temporaryPath, settingsPath);
      });

    await this.writeQueue;
    return normalized;
  }
}
