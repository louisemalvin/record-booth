import { randomUUID } from 'node:crypto';
import { mkdir, open } from 'node:fs/promises';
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

  enqueue(recording: RecordingPayload, outputDirectory: string): SaveRecordingResult {
    const data = toBuffer(recording.data);

    if (!data || data.byteLength === 0) {
      return { accepted: false, error: 'Recording data was empty.' };
    }

    if (!recording.mimeType.toLowerCase().startsWith('video/webm')) {
      return { accepted: false, error: `Unsupported recording type: ${recording.mimeType}` };
    }

    if (typeof outputDirectory !== 'string' || outputDirectory.trim().length === 0) {
      return { accepted: false, error: 'The output directory is not configured.' };
    }

    const job: SaveJob = {
      data: Buffer.from(data),
      directory: path.resolve(outputDirectory),
      filename: createFilename(recording.startedAt, recording.mimeType),
      mimeType: recording.mimeType,
      startedAt: recording.startedAt,
      durationMs: recording.durationMs,
      status: 'queued'
    };

    this.queue.push(job);
    console.info(`Recording save queued: ${job.filename}`);
    void this.processQueue();

    return { accepted: true, filename: job.filename };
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
          await this.writeJob(job);
        }
      }
    } finally {
      this.processing = false;
    }
  }

  private async writeJob(job: SaveJob): Promise<void> {
    job.status = 'writing';
    let fileHandle: Awaited<ReturnType<typeof open>> | undefined;
    let finalPath = path.join(job.directory, job.filename);

    try {
      await mkdir(job.directory, { recursive: true });

      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          fileHandle = await open(finalPath, 'wx');
          break;
        } catch (error) {
          if (!(error instanceof Error) || !('code' in error) || error.code !== 'EEXIST') {
            throw error;
          }

          finalPath = path.join(job.directory, createFilename(job.startedAt, job.mimeType));
        }
      }

      if (!fileHandle) {
        throw new Error('Could not choose a unique recording filename.');
      }

      await fileHandle.writeFile(job.data);
      job.status = 'complete';
      console.info(`Recording saved: ${finalPath} (${job.durationMs} ms)`);
    } catch (error) {
      job.status = 'failed';
      const message = error instanceof Error ? error.message : String(error);
      this.failedSaves.push({ job, error: message });
      console.error(`Recording save failed for ${finalPath}: ${message}`);
      this.onFailure(`Recording save failed for ${finalPath}: ${message}`);
    } finally {
      await fileHandle?.close().catch((error: unknown) => {
        console.error('Could not close the recording file handle.', error);
      });
    }
  }
}
