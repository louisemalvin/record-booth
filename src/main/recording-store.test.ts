import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { RecordingPayload } from '../shared/types';
import { RecordingStore } from './recording-store';

const temporaryDirectories: string[] = [];

async function createTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'record-booth-test-'));
  temporaryDirectories.push(directory);
  return directory;
}

function createPayload(data = Uint8Array.from([1, 2, 3, 4])): RecordingPayload {
  return {
    data: data.buffer,
    mimeType: 'video/webm;codecs=vp8,opus',
    startedAt: '2026-07-30T10:20:30.000Z',
    durationMs: 2_000
  };
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true })
    )
  );
});

describe('RecordingStore', () => {
  it('resolves only after the final recording can be read from disk', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore(() => undefined);
    const result = await store.enqueue(createPayload(), directory);

    expect(result.accepted).toBe(true);
    expect(result.filename).toMatch(/^message-.*\.webm$/);

    const contents = await readFile(path.join(directory, result.filename ?? 'missing'));
    expect([...contents]).toEqual([1, 2, 3, 4]);
    expect((await readdir(directory)).some((name) => name.endsWith('.part'))).toBe(false);
  });

  it('rejects invalid or empty payloads without writing a file', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore(() => undefined);
    const result = await store.enqueue(createPayload(new Uint8Array()), directory);

    expect(result.accepted).toBe(false);
    expect(await readdir(directory)).toEqual([]);
  });

  it('reports write failures and leaves no partial recording beside the target', async () => {
    const directory = await createTemporaryDirectory();
    const occupiedPath = path.join(directory, 'not-a-directory');
    const failures: string[] = [];
    await writeFile(occupiedPath, 'occupied');
    const store = new RecordingStore((message) => failures.push(message));

    const result = await store.enqueue(createPayload(), occupiedPath);

    expect(result.accepted).toBe(false);
    expect(failures).toHaveLength(1);
    expect(await readFile(occupiedPath, 'utf8')).toBe('occupied');

    const retryResults = await store.retryFailed(directory);

    expect(retryResults).toHaveLength(1);
    expect(retryResults[0]?.accepted).toBe(true);
    expect(
      await readFile(path.join(directory, retryResults[0]?.filename ?? 'missing'))
    ).toEqual(Buffer.from([1, 2, 3, 4]));
  });
});
