import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateOutputDirectory } from './output-directory';

const temporaryDirectories: string[] = [];

async function createTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'record-booth-output-test-'));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true }))
  );
});

describe('validateOutputDirectory', () => {
  it('validates an existing directory without creating a missing path', async () => {
    const parent = await createTemporaryDirectory();
    const missingDirectory = path.join(parent, 'removed-drive');

    const result = await validateOutputDirectory(missingDirectory);

    expect(result.valid).toBe(false);
    expect(result.error).toContain('Output folder unavailable');
    expect(await readdir(parent)).toEqual([]);
  });

  it('accepts an existing writable directory', async () => {
    const directory = await createTemporaryDirectory();
    expect((await validateOutputDirectory(directory)).valid).toBe(true);
  });

  it('rejects a path that is not a directory', async () => {
    const parent = await createTemporaryDirectory();
    const filePath = path.join(parent, 'not-a-directory');
    await writeFile(filePath, 'not a directory');

    const result = await validateOutputDirectory(filePath);

    expect(result.valid).toBe(false);
  });
});
