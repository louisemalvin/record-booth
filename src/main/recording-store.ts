import { randomUUID } from 'node:crypto';
import { mkdir, open, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { getRecordingExtension } from '../shared/recording';
import type { RecordingPayload, SaveRecordingResult } from '../shared/types';

type SaveJobStatus = 'queued' | 'writing' | 'complete' | 'failed';

interface SaveJob {
  data: Buffer;
  directory: string;
  filename: string;
  mimeType: string;
  startedAt: string;
  durationMs: number;
  status: SaveJobStatus;
  resolve: (result: SaveRecordingResult) => void;
}

interface FailedSave {
  job: SaveJob;
  error: string;
}

export type SaveFailureHandler = (message: string) => void;

function toBuffer(data: unknown): Buffer | null {
  if (data instanceof ArrayBuffer) {
    return Buffer.from(new Uint8Array(data));
  }

  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }

  return null;
}

function createFilename(startedAt: string, mimeType: string): string {
  const date = new Date(startedAt);
  const timestamp = Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
  const safeTimestamp = timestamp.replaceAll(':', '-').replaceAll('.', '-');
  const suffix = randomUUID().slice(0, 6);
  const extension = getRecordingExtension(mimeType);

  return `message-${safeTimestamp}-${suffix}.${extension}`;
}

export class RecordingStore {
  private readonly queue: SaveJob[] = [];
  private readonly failedSaves: FailedSave[] = [];
  private processing = false;

  constructor(private readonly onFailure: SaveFailureHandler) {}

  enqueue(recording: RecordingPayload, outputDirectory: string): Promise<SaveRecordingResult> {
    const data = toBuffer(recording.data);

    if (!data || data.byteLength === 0) {
      return Promise.resolve({ accepted: false, error: 'Recording data was empty.' });
    }

    if (!recording.mimeType.toLowerCase().startsWith('video/webm')) {
      return Promise.resolve({
        accepted: false,
        error: `Unsupported recording type: ${recording.mimeType}`
      });
    }

    if (typeof outputDirectory !== 'string' || outputDirectory.trim().length === 0) {
      return Promise.resolve({
        accepted: false,
        error: 'The output directory is not configured.'
      });
    }

    return new Promise((resolve) => {
      const job: SaveJob = {
        data: Buffer.from(data),
        directory: path.resolve(outputDirectory),
        filename: createFilename(recording.startedAt, recording.mimeType),
        mimeType: recording.mimeType,
        startedAt: recording.startedAt,
        durationMs: recording.durationMs,
        status: 'queued',
        resolve
      };

      this.queue.push(job);
      console.info(`Recording save queued: ${job.filename}`);
      void this.processQueue();
    });
  }

  retryFailed(outputDirectory: string): Promise<SaveRecordingResult[]> {
    if (typeof outputDirectory !== 'string' || outputDirectory.trim().length === 0) {
      return Promise.resolve([
        { accepted: false, error: 'The retry output directory is not configured.' }
      ]);
    }

    const failures = this.failedSaves.splice(0);

    if (failures.length === 0) {
      return Promise.resolve([]);
    }

    const retryDirectory = path.resolve(outputDirectory);
    const results = failures.map(({ job }) =>
      new Promise<SaveRecordingResult>((resolve) => {
        job.directory = retryDirectory;
        job.status = 'queued';
        job.resolve = resolve;
        this.queue.push(job);
        console.info(`Recording save re-queued: ${job.filename}`);
      })
    );

    void this.processQueue();
    return Promise.all(results);
  }

  private async processQueue(): Promise<void> {
    if (this.processing) {
      return;
    }

    this.processing = true;

    try {
      while (this.queue.length > 0) {
        const job = this.queue.shift();

        if (job) {
          job.resolve(await this.writeJob(job));
        }
      }
    } finally {
      this.processing = false;
    }
  }

  private async syncDirectory(directory: string): Promise<void> {
    const directoryHandle = await open(directory, 'r');

    try {
      await directoryHandle.sync();
    } catch (error) {
      console.warn(`Could not sync recording directory metadata for ${directory}.`, error);
    } finally {
      await directoryHandle.close();
    }
  }

  private async writeJob(job: SaveJob): Promise<SaveRecordingResult> {
    job.status = 'writing';
    let fileHandle: Awaited<ReturnType<typeof open>> | undefined;
    const finalPath = path.join(job.directory, job.filename);
    const temporaryPath = path.join(
      job.directory,
      `.${job.filename}.${randomUUID()}.part`
    );

    try {
      await mkdir(job.directory, { recursive: true });
      fileHandle = await open(temporaryPath, 'wx');
      await fileHandle.writeFile(job.data);
      await fileHandle.sync();
      await fileHandle.close();
      fileHandle = undefined;
      await rename(temporaryPath, finalPath);
      await this.syncDirectory(job.directory);
      job.status = 'complete';
      console.info(`Recording saved: ${finalPath} (${job.durationMs} ms)`);
      job.data = Buffer.alloc(0);
      return { accepted: true, filename: job.filename };
    } catch (error) {
      job.status = 'failed';
      const message = error instanceof Error ? error.message : String(error);
      this.failedSaves.push({ job, error: message });
      console.error(`Recording save failed for ${finalPath}: ${message}`);
      this.onFailure(`Recording save failed for ${finalPath}: ${message}`);
      return { accepted: false, error: message };
    } finally {
      await fileHandle?.close().catch((error: unknown) => {
        console.error('Could not close the recording file handle.', error);
      });
      await unlink(temporaryPath).catch(() => undefined);
    }
  }
}
