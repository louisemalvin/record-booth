import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getPath = vi.hoisted(() => vi.fn());

vi.mock('electron', () => ({
  app: { getPath }
}));

import { SettingsStore } from './settings-store';

const temporaryDirectories: string[] = [];

async function createTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'record-booth-settings-test-'));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true }))
  );
});

describe('SettingsStore fresh-install output directory', () => {
  let userDataDirectory: string;
  let videosDirectory: string;

  beforeEach(async () => {
    userDataDirectory = await createTemporaryDirectory();
    videosDirectory = await createTemporaryDirectory();
    getPath.mockImplementation((name: string) =>
      name === 'userData' ? userDataDirectory : videosDirectory
    );
  });

  it('creates the default folder only when settings are genuinely fresh', async () => {
    const store = new SettingsStore();

    const settings = await store.load();

    expect(settings.outputDirectory).toBe(path.join(videosDirectory, 'Wedding Message Booth'));
    expect((await stat(settings.outputDirectory)).isDirectory()).toBe(true);
  });

  it('does not recreate a missing persisted output path', async () => {
    const missingOutputDirectory = path.join(videosDirectory, 'Wedding Message Booth');
    await writeFile(
      path.join(userDataDirectory, 'settings.json'),
      JSON.stringify({ outputDirectory: missingOutputDirectory })
    );

    const settings = await new SettingsStore().load();

    expect(settings.outputDirectory).toBe(missingOutputDirectory);
    await expect(stat(missingOutputDirectory)).rejects.toThrow();
  });
});
