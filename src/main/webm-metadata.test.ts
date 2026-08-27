import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { addWebmDurationMetadata, rewriteWebmMetadata } from './webm-metadata';

const temporaryDirectories: string[] = [];

function encodeSize(size: number): Buffer {
  if (size > 126) {
    throw new Error('Test fixture element is too large.');
  }
  return Buffer.from([0x80 | size]);
}

function element(id: number[], data: Buffer): Buffer {
  return Buffer.concat([Buffer.from(id), encodeSize(data.length), data]);
}

function uint(value: number): Buffer {
  if (value <= 0xff) {
    return Buffer.from([value]);
  }
  if (value <= 0xffff) {
    const result = Buffer.alloc(2);
    result.writeUInt16BE(value);
    return result;
  }
  const result = Buffer.alloc(3);
  result.writeUIntBE(value, 0, 3);
  return result;
}

function webmFixture(durationMs?: number): Buffer {
  const ebmlHeader = element(
    [0x1a, 0x45, 0xdf, 0xa3],
    element([0x42, 0x82], Buffer.from('webm'))
  );
  const infoChildren = [
    element([0x2a, 0xd7, 0xb1], uint(1_000_000)),
    element([0x4d, 0x80], Buffer.from('Chrome')),
    element([0x57, 0x41], Buffer.from('Chrome'))
  ];

  if (durationMs !== undefined) {
    const duration = Buffer.alloc(8);
    duration.writeDoubleBE(durationMs);
    infoChildren.splice(1, 0, element([0x44, 0x89], duration));
  }

  const info = element([0x15, 0x49, 0xa9, 0x66], Buffer.concat(infoChildren));
  const tracks = element([0x16, 0x54, 0xae, 0x6b], Buffer.alloc(0));
  const cluster = Buffer.concat([
    Buffer.from([0x1f, 0x43, 0xb6, 0x75, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
    Buffer.from([1, 2, 3, 4])
  ]);

  return Buffer.concat([
    ebmlHeader,
    Buffer.from([0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
    info,
    tracks,
    cluster
  ]);
}

function readDuration(buffer: Buffer): number {
  const marker = buffer.indexOf(Buffer.from([0x44, 0x89, 0x88]));

  if (marker < 0) {
    throw new Error('Duration element was not found.');
  }

  return buffer.readDoubleBE(marker + 3);
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true })
    )
  );
});

describe('WebM metadata finalization', () => {
  it('adds duration metadata without changing the existing media bytes', () => {
    const original = webmFixture();
    const mediaMarker = Buffer.from([1, 2, 3, 4]);
    const updated = addWebmDurationMetadata(original, 4_919);

    expect(readDuration(updated)).toBe(4_919);
    expect(updated.subarray(updated.indexOf(mediaMarker))).toEqual(
      original.subarray(original.indexOf(mediaMarker))
    );
  });

  it('updates an existing duration instead of adding another element', () => {
    const updated = addWebmDurationMetadata(webmFixture(100), 2_500);

    expect(readDuration(updated)).toBe(2_500);
    expect(updated.indexOf(Buffer.from([0x44, 0x89, 0x88]))).toBe(
      updated.lastIndexOf(Buffer.from([0x44, 0x89, 0x88]))
    );
  });

  it('rewrites the file atomically with duration metadata', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'record-booth-webm-test-'));
    temporaryDirectories.push(directory);
    const filePath = path.join(directory, 'message.webm.part');
    await writeFile(filePath, webmFixture());

    await rewriteWebmMetadata(filePath, 3_200);

    const updated = await readFile(filePath);
    expect(readDuration(updated)).toBe(3_200);
    expect(await readdir(directory)).toEqual(['message.webm.part']);
  });
});
