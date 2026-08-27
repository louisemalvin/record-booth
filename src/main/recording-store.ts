import { constants } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { access, open, readdir, rename, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { isSupportedRecordingMimeType } from '../shared/recording';
import type {
  FinalizeRecordingFileRequest,
  FinalizeRecordingFileResult,
  RecordingCompletionKind,
  RecoverIncompleteRecordingsResult,
  StartRecordingFileRequest,
  StartRecordingFileResult
} from '../shared/types';
import { rewriteWebmMetadata, WEBM_METADATA_REWRITE_SUFFIX } from './webm-metadata';

type RecordingFileHandle = Awaited<ReturnType<typeof open>>;

interface ActiveRecordingSession {
  sessionId: string;
  directory: string;
  partialPath: string;
  filenameStem: string;
  nextSequence: number;
  fileHandle: RecordingFileHandle;
  writeChain: Promise<void>;
  writeError: unknown | null;
}

const PARTIAL_FILE_PATTERN =
  /^\.message-(.+)-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.webm\.part$/i;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function errorCode(error: unknown): string | undefined {
  return error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code)
    : undefined;
}

function makeFilesystemError(message: string, code: string): NodeJS.ErrnoException {
  const error = new Error(message) as NodeJS.ErrnoException;
  error.code = code;
  return error;
}

function safeTimestamp(startedAt: string): string {
  const date = new Date(startedAt);
  const timestamp = Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();

  return timestamp.replaceAll(':', '-').replaceAll('.', '-');
}

function validateMimeType(mimeType: string): void {
  if (!isSupportedRecordingMimeType(mimeType)) {
    throw new Error(`Unsupported recording type: ${mimeType}`);
  }
}

function validateSessionId(sessionId: string): void {
  if (typeof sessionId !== 'string' || sessionId.trim().length === 0) {
    throw new Error('The recording session ID is invalid.');
  }
}

function validateDuration(durationMs: number): void {
  if (!Number.isFinite(durationMs) || durationMs < 0) {
    throw new Error('The recording duration is invalid.');
  }
}

function validateCompletion(completion: RecordingCompletionKind): void {
  if (completion !== 'complete' && completion !== 'incomplete') {
    throw new Error('The recording completion status is invalid.');
  }
}

function toBuffer(data: unknown): Buffer | null {
  if (data instanceof ArrayBuffer) {
    return Buffer.from(new Uint8Array(data));
  }

  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }

  return null;
}

async function ensureExistingWritableDirectory(directory: string): Promise<void> {
  const directoryStats = await stat(directory);

  if (!directoryStats.isDirectory()) {
    throw makeFilesystemError('The selected output path is not a directory.', 'ENOTDIR');
  }

  await access(directory, constants.W_OK);
}

async function syncDirectory(directory: string): Promise<void> {
  try {
    const directoryHandle = await open(directory, 'r');

    try {
      await directoryHandle.sync();
    } finally {
      await directoryHandle.close();
    }
  } catch (error) {
    console.warn(`Could not sync recording directory metadata for ${directory}.`, error);
  }
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function uniqueIncompletePath(
  directory: string,
  timestamp: string,
  originalUuid: string
): Promise<string> {
  const base = `message-${timestamp}-${originalUuid}`;
  let candidate = path.join(directory, `${base}-incomplete.webm`);

  while (await pathExists(candidate)) {
    candidate = path.join(directory, `${base}-${randomUUID()}-incomplete.webm`);
  }

  return candidate;
}

export class RecordingStore {
  private activeSession: ActiveRecordingSession | null = null;
  private openingSession = false;

  async startRecordingFile(
    request: StartRecordingFileRequest,
    outputDirectory: string
  ): Promise<StartRecordingFileResult> {
    if (this.activeSession || this.openingSession) {
      throw new Error('Another recording session is already open.');
    }

    if (typeof outputDirectory !== 'string' || outputDirectory.trim().length === 0) {
      throw new Error('The output directory is not configured.');
    }

    if (typeof request.startedAt !== 'string' || request.startedAt.trim().length === 0) {
      throw new Error('The recording start time is invalid.');
    }

    if (typeof request.mimeType !== 'string' || request.mimeType.trim().length === 0) {
      throw new Error('The recording MIME type is invalid.');
    }

    validateMimeType(request.mimeType);

    this.openingSession = true;
    const directory = path.resolve(outputDirectory);

    try {
      await ensureExistingWritableDirectory(directory);

      const sessionId = randomUUID();
      const filenameStem = `message-${safeTimestamp(request.startedAt)}-${sessionId}`;
      const partialPath = path.join(directory, `.${filenameStem}.webm.part`);
      const fileHandle = await open(partialPath, 'wx');

      this.activeSession = {
        sessionId,
        directory,
        partialPath,
        filenameStem,
        nextSequence: 0,
        fileHandle,
        writeChain: Promise.resolve(),
        writeError: null
      };

      console.info(`Recording file opened: ${partialPath}`);
      return { sessionId };
    } catch (error) {
      console.error(`Could not open recording file in ${directory}.`, error);
      throw error;
    } finally {
      this.openingSession = false;
    }
  }

  async appendRecordingChunk(
    sessionId: string,
    sequence: number,
    data: ArrayBuffer
  ): Promise<void> {
    validateSessionId(sessionId);

    if (!Number.isInteger(sequence) || sequence < 0) {
      throw new Error('The recording chunk sequence is invalid.');
    }

    const chunk = toBuffer(data);

    if (!chunk || chunk.byteLength === 0) {
      throw new Error('The recording chunk was empty.');
    }

    const session = this.activeSession;

    if (!session || session.sessionId !== sessionId) {
      throw new Error('The recording session is not open.');
    }

    const writeOperation = session.writeChain.then(async () => {
      if (sequence !== session.nextSequence) {
        throw new Error(
          `The recording chunk sequence was ${sequence}; expected ${session.nextSequence}.`
        );
      }

      try {
        await session.fileHandle.writeFile(chunk);
      } catch (error) {
        session.writeError ??= error;
        console.error(
          `Could not append recording chunk ${sequence} for ${session.partialPath}.`,
          error
        );
        throw error;
      }

      session.nextSequence += 1;
    });
    session.writeChain = writeOperation.catch((writeError: unknown) => {
      session.writeError ??= writeError;
    });
    await writeOperation;
  }

  async finalizeRecordingFile(
    request: FinalizeRecordingFileRequest
  ): Promise<FinalizeRecordingFileResult> {
    validateSessionId(request.sessionId);
    validateDuration(request.durationMs);
    validateCompletion(request.completion);

    const session = this.activeSession;

    if (!session || session.sessionId !== request.sessionId) {
      throw new Error('The recording session is not open.');
    }

    await session.writeChain;

    if (session.writeError) {
      throw session.writeError;
    }

    const suffix = request.completion === 'incomplete' ? '-incomplete' : '';
    let finalPath = path.join(session.directory, `${session.filenameStem}${suffix}.webm`);
    let closed = false;

    try {
      const fileStats = await stat(session.partialPath);

      if (fileStats.size === 0) {
        throw new Error('No recording data was received.');
      }

      await session.fileHandle.sync();
      await session.fileHandle.close();
      closed = true;
      await rewriteWebmMetadata(session.partialPath, request.durationMs);

      // The handle is closed before rename so the final file is visible only
      // after all bytes have been flushed from the open partial.
      while (await pathExists(finalPath)) {
        finalPath = path.join(
          session.directory,
          `${session.filenameStem}-${randomUUID()}${suffix}.webm`
        );
      }

      await rename(session.partialPath, finalPath);
      await syncDirectory(session.directory);
      console.info(
        `Recording finalized: ${finalPath} (${request.durationMs} ms, ${request.completion})`
      );
      return { filename: path.basename(finalPath) };
    } catch (error) {
      console.error(
        `Recording finalization failed for ${session.partialPath}: ${errorMessage(error)}`,
        error
      );
      throw error;
    } finally {
      if (!closed) {
        await session.fileHandle.close().catch((error: unknown) => {
          console.warn(`Could not close recording ${session.partialPath} after finalization failure.`, error);
        });
      }
      this.activeSession = null;
    }
  }

  async abandonRecordingFile(sessionId: string): Promise<void> {
    validateSessionId(sessionId);

    const session = this.activeSession;

    if (!session || session.sessionId !== sessionId) {
      return;
    }

    try {
      await session.writeChain.catch((error: unknown) => {
        console.error(
          `The recording append failed before abandon for ${session.partialPath}: ${errorMessage(error)}`,
          error
        );
      });

      let syncSucceeded = false;
      let closeSucceeded = false;

      try {
        await session.fileHandle.sync();
        syncSucceeded = true;
      } catch (error) {
        console.error(`Could not sync abandoned recording ${session.partialPath}.`, error);
      }

      try {
        await session.fileHandle.close();
        closeSucceeded = true;
      } catch (error) {
        console.error(`Could not close abandoned recording ${session.partialPath}.`, error);
      }

      if (!syncSucceeded || !closeSucceeded) {
        console.warn(`Preserved abandoned recording partial: ${session.partialPath}`);
        return;
      }

      try {
        const fileStats = await stat(session.partialPath);

        if (fileStats.size === 0) {
          await unlink(session.partialPath);
          console.info(`Deleted zero-byte abandoned recording: ${session.partialPath}`);
        } else {
          console.warn(`Preserved abandoned recording partial: ${session.partialPath}`);
        }
      } catch (error) {
        console.error(
          `Could not inspect abandoned recording ${session.partialPath}; preserving it.`,
          error
        );
      }
    } finally {
      this.activeSession = null;
    }
  }

  async recoverIncompleteRecordings(
    outputDirectory: string
  ): Promise<RecoverIncompleteRecordingsResult> {
    if (typeof outputDirectory !== 'string' || outputDirectory.trim().length === 0) {
      throw new Error('The output directory is not configured.');
    }

    const directory = path.resolve(outputDirectory);

    try {
      await ensureExistingWritableDirectory(directory);
    } catch (error) {
      console.error(`Could not scan recording recovery directory ${directory}.`, error);
      const unavailable = new Error(`Output folder unavailable: ${errorMessage(error)}`, {
        cause: error
      }) as NodeJS.ErrnoException;
      unavailable.code = errorCode(error);
      throw unavailable;
    }

    let entries;

    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch (error) {
      console.error(`Could not read recording recovery directory ${directory}.`, error);
      const unavailable = new Error(`Output folder unavailable: ${errorMessage(error)}`, {
        cause: error
      }) as NodeJS.ErrnoException;
      unavailable.code = errorCode(error);
      throw unavailable;
    }

    let recoveredCount = 0;
    let deletedEmptyCount = 0;

    for (const entry of entries) {
      if (!entry.isFile()) {
        continue;
      }

      if (entry.name.endsWith(WEBM_METADATA_REWRITE_SUFFIX)) {
        const sourceName = entry.name.slice(0, -WEBM_METADATA_REWRITE_SUFFIX.length);

        if (PARTIAL_FILE_PATTERN.test(sourceName)) {
          await unlink(path.join(directory, entry.name)).catch((error: unknown) => {
            console.warn(`Could not remove stale WebM metadata rewrite ${entry.name}.`, error);
          });
        }
        continue;
      }

      const match = PARTIAL_FILE_PATTERN.exec(entry.name);

      if (!match) {
        continue;
      }

      const partialPath = path.join(directory, entry.name);
      let fileStats;

      try {
        fileStats = await stat(partialPath);
      } catch (error) {
        console.error(`Could not inspect recording partial ${partialPath}.`, error);
        throw new Error(`An incomplete recording could not be recovered: ${errorMessage(error)}`, {
          cause: error
        });
      }

      if (fileStats.size === 0) {
        try {
          await unlink(partialPath);
          deletedEmptyCount += 1;
        } catch (error) {
          console.error(`Could not delete zero-byte recording partial ${partialPath}.`, error);
          throw new Error(`An incomplete recording could not be recovered: ${errorMessage(error)}`, {
            cause: error
          });
        }
        continue;
      }

      const timestamp = match[1];
      const originalUuid = match[2];
      const destination = await uniqueIncompletePath(directory, timestamp, originalUuid);

      try {
        await rename(partialPath, destination);
        recoveredCount += 1;
      } catch (error) {
        console.error(
          `Could not preserve recording partial ${partialPath} as ${destination}.`,
          error
        );
        throw new Error(`An incomplete recording could not be recovered: ${errorMessage(error)}`, {
          cause: error
        });
      }
    }

    if (recoveredCount > 0 || deletedEmptyCount > 0) {
      await syncDirectory(directory);
    }

    return { recoveredCount, deletedEmptyCount };
  }
}
