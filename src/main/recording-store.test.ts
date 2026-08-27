import { mkdtemp, open, readFile, readdir, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecordingStore } from './recording-store';

const { rewriteWebmMetadata } = vi.hoisted(() => ({
  rewriteWebmMetadata: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('./webm-metadata', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./webm-metadata')>()),
  rewriteWebmMetadata
}));

const temporaryDirectories: string[] = [];
const startedAt = '2026-07-30T10:20:30.000Z';
const mimeType = 'video/webm;codecs=vp8,opus';

async function createTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'record-booth-test-'));
  temporaryDirectories.push(directory);
  return directory;
}

function chunk(...bytes: number[]): ArrayBuffer {
  return Uint8Array.from(bytes).buffer;
}

async function partialNames(directory: string): Promise<string[]> {
  return (await readdir(directory)).filter((name) => name.endsWith('.webm.part'));
}

afterEach(async () => {
  vi.clearAllMocks();
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true })
    )
  );
});

describe('RecordingStore', () => {
  it('opens one hidden partial exclusively and writes chunks in sequence', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();
    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);

    expect(sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(await partialNames(directory)).toHaveLength(1);

    await store.appendRecordingChunk(sessionId, 0, chunk(1, 2));
    await store.appendRecordingChunk(sessionId, 1, chunk(3, 4));

    const partial = (await partialNames(directory))[0];
    expect(partial).toMatch(/^\.message-.*-[0-9a-f-]{36}\.webm\.part$/);
    expect(await readFile(path.join(directory, partial ?? 'missing'))).toEqual(
      Buffer.from([1, 2, 3, 4])
    );
  });

  it('rejects unsupported MIME types, empty chunks, unknown sessions, and concurrent starts', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();

    await expect(
      store.startRecordingFile({ mimeType: 'video/mp4', startedAt }, directory)
    ).rejects.toThrow('Unsupported recording type');

    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);

    await expect(store.startRecordingFile({ mimeType, startedAt }, directory)).rejects.toThrow(
      'Another recording session'
    );
    await expect(store.appendRecordingChunk('unknown', 0, chunk(1))).rejects.toThrow(
      'session is not open'
    );
    await expect(store.appendRecordingChunk(sessionId, 0, new ArrayBuffer(0))).rejects.toThrow(
      'chunk was empty'
    );
    await expect(store.appendRecordingChunk(sessionId, 1, chunk(1))).rejects.toThrow(
      'expected 0'
    );
    await store.abandonRecordingFile(sessionId);
  });

  it('serializes concurrent appends and rejects the first out-of-order sequence', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();
    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);

    const first = store.appendRecordingChunk(sessionId, 1, chunk(2));
    const second = store.appendRecordingChunk(sessionId, 0, chunk(1));

    await expect(first).rejects.toThrow('expected 0');
    await expect(second).resolves.toBeUndefined();
    const partial = (await partialNames(directory))[0] ?? '';
    expect(await readFile(path.join(directory, partial))).toEqual(Buffer.from([1]));
    await store.abandonRecordingFile(sessionId);
  });

  it('finalizes a complete recording only after closing and removes the partial', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();
    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);

    await store.appendRecordingChunk(sessionId, 0, chunk(1, 2));
    await store.appendRecordingChunk(sessionId, 1, chunk(3, 4));
    const result = await store.finalizeRecordingFile({
      sessionId,
      durationMs: 2_000,
      completion: 'complete'
    });

    expect(result.filename).toMatch(/^message-.*\.webm$/);
    expect(result.filename).not.toContain('incomplete');
    expect(await readFile(path.join(directory, result.filename))).toEqual(
      Buffer.from([1, 2, 3, 4])
    );
    expect(rewriteWebmMetadata).toHaveBeenCalledWith(expect.stringMatching(/\.webm\.part$/), 2_000);
    expect(await partialNames(directory)).toEqual([]);
  });

  it('preserves the partial recording when metadata finalization fails', async () => {
    const directory = await createTemporaryDirectory();
    rewriteWebmMetadata.mockRejectedValueOnce(new Error('invalid WebM'));
    const store = new RecordingStore();
    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);

    await store.appendRecordingChunk(sessionId, 0, chunk(1, 2, 3, 4));
    await expect(
      store.finalizeRecordingFile({
        sessionId,
        durationMs: 2_000,
        completion: 'complete'
      })
    ).rejects.toThrow('invalid WebM');

    const partial = (await partialNames(directory))[0] ?? '';
    expect(await readFile(path.join(directory, partial))).toEqual(Buffer.from([1, 2, 3, 4]));
  });

  it('finalizes an interrupted recording with an incomplete suffix', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();
    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);

    await store.appendRecordingChunk(sessionId, 0, chunk(5, 6));
    const result = await store.finalizeRecordingFile({
      sessionId,
      durationMs: 1_000,
      completion: 'incomplete'
    });

    expect(result.filename).toMatch(/^message-.*-incomplete\.webm$/);
    expect(await partialNames(directory)).toEqual([]);
  });

  it('does not overwrite an existing final recording when names collide', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();
    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);
    const partial = (await partialNames(directory))[0] ?? '';
    const stem = partial.slice(1, -'.webm.part'.length);
    const occupiedPath = path.join(directory, `${stem}.webm`);
    await writeFile(occupiedPath, 'keep me');

    await store.appendRecordingChunk(sessionId, 0, chunk(7));
    const result = await store.finalizeRecordingFile({
      sessionId,
      durationMs: 500,
      completion: 'complete'
    });

    expect(await readFile(occupiedPath, 'utf8')).toBe('keep me');
    expect(result.filename).not.toBe(path.basename(occupiedPath));
    expect(await readFile(path.join(directory, result.filename))).toEqual(Buffer.from([7]));
  });

  it('abandons an empty partial but preserves non-empty bytes for recovery', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();
    const empty = await store.startRecordingFile({ mimeType, startedAt }, directory);
    await store.abandonRecordingFile(empty.sessionId);
    expect(await partialNames(directory)).toEqual([]);

    const nonEmpty = await store.startRecordingFile({ mimeType, startedAt }, directory);
    await store.appendRecordingChunk(nonEmpty.sessionId, 0, chunk(9, 8));
    await store.abandonRecordingFile(nonEmpty.sessionId);

    const partial = (await partialNames(directory))[0];
    expect(partial).toBeDefined();
    expect(await stat(path.join(directory, partial ?? 'missing'))).toMatchObject({ size: 2 });
  });

  it('does not create an explicitly selected output directory', async () => {
    const parent = await createTemporaryDirectory();
    const missingDirectory = path.join(parent, 'removed-drive');
    const store = new RecordingStore();

    await expect(store.startRecordingFile({ mimeType, startedAt }, missingDirectory)).rejects.toThrow(
      /ENOENT|no such file/i
    );
    await expect(store.recoverIncompleteRecordings(missingDirectory)).rejects.toThrow(
      'Output folder unavailable'
    );
    await expect(stat(missingDirectory)).rejects.toThrow();
  });

  it('preserves bytes written before an append failure based on actual file size', async () => {
    const directory = await createTemporaryDirectory();
    const store = new RecordingStore();
    const { sessionId } = await store.startRecordingFile({ mimeType, startedAt }, directory);
    const probePath = path.join(directory, 'file-handle-probe');
    const probeHandle = await open(probePath, 'w');
    const fileHandlePrototype = Object.getPrototypeOf(probeHandle) as {
      writeFile: (data: Uint8Array) => Promise<void>;
    };
    await probeHandle.close();
    await unlink(probePath);

    const originalWriteFile = fileHandlePrototype.writeFile;
    const writeFileSpy = vi
      .spyOn(fileHandlePrototype, 'writeFile')
      .mockImplementation(async function (this: unknown, data: Uint8Array): Promise<void> {
        await originalWriteFile.call(this as never, data);
        const error = new Error('No space left on device') as NodeJS.ErrnoException;
        error.code = 'ENOSPC';
        throw error;
      });

    try {
      await expect(store.appendRecordingChunk(sessionId, 0, chunk(7, 8, 9))).rejects.toThrow(
        'No space left on device'
      );
      await store.abandonRecordingFile(sessionId);
    } finally {
      writeFileSpy.mockRestore();
    }

    const partial = (await partialNames(directory))[0];
    expect(partial).toBeDefined();
    expect(await stat(path.join(directory, partial ?? 'missing'))).toMatchObject({ size: 3 });
  });

  it('recovers non-empty app partials, deletes only empty app partials, and ignores unrelated parts', async () => {
    const directory = await createTemporaryDirectory();
    await writeFile(
      path.join(directory, '.message-2026-07-30T10-20-30-000Z-123e4567-e89b-12d3-a456-426614174000.webm.part'),
      Buffer.from([1, 2])
    );
    await writeFile(
      path.join(directory, '.message-2026-07-30T10-20-31-000Z-123e4567-e89b-12d3-a456-426614174001.webm.part'),
      ''
    );
    await writeFile(path.join(directory, 'unrelated.webm.part'), Buffer.from([3]));
    await writeFile(
      path.join(directory, '.message-2026-07-30T10-20-32-000Z-123e4567-e89b-12d3-a456-426614174002.webm.part.metadata-rewrite'),
      Buffer.from([4])
    );

    const result = await new RecordingStore().recoverIncompleteRecordings(directory);

    expect(result).toEqual({ recoveredCount: 1, deletedEmptyCount: 1 });
    expect(await readdir(directory)).toEqual([
      'message-2026-07-30T10-20-30-000Z-123e4567-e89b-12d3-a456-426614174000-incomplete.webm',
      'unrelated.webm.part'
    ]);
  });

  it('adds a UUID when an incomplete recovery target already exists', async () => {
    const directory = await createTemporaryDirectory();
    const partialName =
      '.message-2026-07-30T10-20-30-000Z-123e4567-e89b-12d3-a456-426614174000.webm.part';
    const targetName = partialName.slice(1, -'.webm.part'.length) + '-incomplete.webm';
    await writeFile(path.join(directory, partialName), Buffer.from([1]));
    await writeFile(path.join(directory, targetName), Buffer.from([2]));

    const result = await new RecordingStore().recoverIncompleteRecordings(directory);
    const names = await readdir(directory);

    expect(result.recoveredCount).toBe(1);
    expect(await readFile(path.join(directory, targetName))).toEqual(Buffer.from([2]));
    expect(names.some((name) => name.endsWith('-incomplete.webm') && name !== targetName)).toBe(
      true
    );
  });
});
