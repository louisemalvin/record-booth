import { randomUUID } from 'node:crypto';
import { access, mkdir, open, readdir, rename, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import {
  getRecordingExtension,
  isSupportedRecordingMimeType
} from '../shared/recording';
import type {
  FinalizeRecordingFileRequest,
  FinalizeRecordingFileResult,
  RecordingCompletionKind,
  RecoverIncompleteRecordingsResult,
  StartRecordingFileRequest,
  StartRecordingFileResult
} from '../shared/types';

type RecordingFileHandle = Awaited<ReturnType<typeof open>>;

interface ActiveRecordingSession {
  sessionId: string;
  directory: string;
  partialPath: string;
  filenameStem: string;
  mimeType: string;
  nextSequence: number;
  bytesWritten: number;
  fileHandle: RecordingFileHandle;
  writeChain: Promise<void>;
  writeError: unknown | null;
}

const PARTIAL_FILE_PATTERN =
  /^\.message-(.+)-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.webm\.part$/i;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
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

async function syncDirectory(directory: string): Promise<void> {
  const directoryHandle = await open(directory, 'r');

  try {
    await directoryHandle.sync();
  } catch (error) {
    console.warn(`Could not sync recording directory metadata for ${directory}.`, error);
  } finally {
    await directoryHandle.close();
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

    if (
      typeof outputDirectory !== 'string' ||
      outputDirectory.trim().length === 0
    ) {
      throw new Error('The output directory is not configured.');
    }

    if (
      typeof request.startedAt !== 'string' ||
      request.startedAt.trim().length === 0
    ) {
      throw new Error('The recording start time is invalid.');
    }

    if (typeof request.mimeType !== 'string' || request.mimeType.trim().length === 0) {
      throw new Error('The recording MIME type is invalid.');
    }

    validateMimeType(request.mimeType);

    this.openingSession = true;

    try {
      const directory = path.resolve(outputDirectory);
      await mkdir(directory, { recursive: true });

      const sessionId = randomUUID();
      const filenameStem = `message-${safeTimestamp(request.startedAt)}-${sessionId}`;
      const partialPath = path.join(directory, `.${filenameStem}.webm.part`);
      const fileHandle = await open(partialPath, 'wx');

      this.activeSession = {
        sessionId,
        directory,
        partialPath,
        filenameStem,
        mimeType: request.mimeType,
        nextSequence: 0,
        bytesWritten: 0,
        fileHandle,
        writeChain: Promise.resolve(),
        writeError: null
      };

      console.info(`Recording file opened: ${partialPath}`);
      return { sessionId };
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

      await session.fileHandle.writeFile(chunk);
      session.nextSequence += 1;
      session.bytesWritten += chunk.byteLength;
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

    if (session.bytesWritten === 0) {
      throw new Error('No recording data was received.');
    }

    const suffix = request.completion === 'incomplete' ? '-incomplete' : '';
    let finalPath = path.join(
      session.directory,
      `${session.filenameStem}${suffix}.${getRecordingExtension(session.mimeType)}`
    );

    try {
      await session.fileHandle.sync();
      await session.fileHandle.close();

      // The handle is closed before rename so the final file is visible only
      // after all bytes have been flushed from the open partial.

      while (await pathExists(finalPath)) {
        finalPath = path.join(
          session.directory,
          `${session.filenameStem}-${randomUUID()}${suffix}.${getRecordingExtension(session.mimeType)}`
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
      await session.fileHandle.close().catch(() => undefined);
      this.activeSession = null;
    }
  }

  async abandonRecordingFile(sessionId: string): Promise<void> {
    validateSessionId(sessionId);

    const session = this.activeSession;

    if (!session || session.sessionId !== sessionId) {
      return;
    }

    await session.writeChain.catch((error: unknown) => {
      console.warn(`The last recording append failed before abandon: ${errorMessage(error)}`);
    });

    try {
      await session.fileHandle.sync();
    } catch (error) {
      console.warn(`Could not sync abandoned recording ${session.partialPath}.`, error);
    }

    try {
      await session.fileHandle.close();
    } catch (error) {
      console.warn(`Could not close abandoned recording ${session.partialPath}.`, error);
    }

    if (session.bytesWritten === 0) {
      await unlink(session.partialPath).catch(() => undefined);
    } else {
      console.warn(`Preserved abandoned recording partial: ${session.partialPath}`);
    }

    this.activeSession = null;
  }

  async recoverIncompleteRecordings(
    outputDirectory: string
  ): Promise<RecoverIncompleteRecordingsResult> {
    if (typeof outputDirectory !== 'string' || outputDirectory.trim().length === 0) {
      throw new Error('The output directory is not configured.');
    }

    const directory = path.resolve(outputDirectory);
    await mkdir(directory, { recursive: true });
    const entries = await readdir(directory, { withFileTypes: true });
    let recoveredCount = 0;
    let deletedEmptyCount = 0;

    for (const entry of entries) {
      if (!entry.isFile()) {
        continue;
      }

      const match = PARTIAL_FILE_PATTERN.exec(entry.name);

      if (!match) {
        continue;
      }

      const partialPath = path.join(directory, entry.name);
      const fileStats = await stat(partialPath);

      if (fileStats.size === 0) {
        await unlink(partialPath);
        deletedEmptyCount += 1;
        continue;
      }

      const timestamp = match[1];
      const originalUuid = match[2];
      const destination = await uniqueIncompletePath(directory, timestamp, originalUuid);
      await rename(partialPath, destination);
      recoveredCount += 1;
    }

    if (recoveredCount > 0 || deletedEmptyCount > 0) {
      await syncDirectory(directory);
    }

    return { recoveredCount, deletedEmptyCount };
  }

}
