import { open, rename, unlink } from 'node:fs/promises';

const EBML_HEADER_ID = 0x1a45dfa3;
const SEGMENT_ID = 0x18538067;
const INFO_ID = 0x1549a966;
const TIMESTAMP_SCALE_ID = 0x2ad7b1;
const DURATION_ID = 0x4489;
const DEFAULT_TIMESTAMP_SCALE_NS = 1_000_000;
const HEADER_READ_BYTES = 64 * 1024;
const COPY_BUFFER_BYTES = 1024 * 1024;

export const WEBM_METADATA_REWRITE_SUFFIX = '.metadata-rewrite';

interface EbmlElement {
  id: number;
  sizeStart: number;
  dataStart: number;
  dataEnd: number;
  unknownSize: boolean;
}

function leadingZeroBits(value: number): number {
  let mask = 0x80;

  for (let count = 0; count < 8; count += 1) {
    if ((value & mask) !== 0) {
      return count;
    }
    mask >>= 1;
  }

  throw new Error('Invalid EBML variable-length integer.');
}

function readElement(buffer: Buffer, offset: number): EbmlElement {
  if (offset >= buffer.length) {
    throw new Error('Unexpected end of WebM metadata.');
  }

  const idLength = leadingZeroBits(buffer[offset]) + 1;
  const sizeStart = offset + idLength;

  if (idLength > 4 || sizeStart >= buffer.length) {
    throw new Error('Invalid WebM element ID.');
  }

  let id = 0;
  for (let index = offset; index < sizeStart; index += 1) {
    id = id * 256 + buffer[index];
  }

  const sizeLength = leadingZeroBits(buffer[sizeStart]) + 1;
  const dataStart = sizeStart + sizeLength;

  if (dataStart > buffer.length) {
    throw new Error('Invalid WebM element size.');
  }

  let size = BigInt(buffer[sizeStart] & (0xff >> sizeLength));
  let unknownSize = size === BigInt(0xff >> sizeLength);

  for (let index = sizeStart + 1; index < dataStart; index += 1) {
    size = size * 256n + BigInt(buffer[index]);
    unknownSize = unknownSize && buffer[index] === 0xff;
  }

  if (!unknownSize && size > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('The WebM element is too large to process safely.');
  }

  return {
    id,
    sizeStart,
    dataStart,
    dataEnd: unknownSize ? Number.POSITIVE_INFINITY : dataStart + Number(size),
    unknownSize
  };
}

function encodeElementSize(size: number): Buffer {
  const value = BigInt(size);

  for (let length = 1; length <= 8; length += 1) {
    const maximumValue = (1n << BigInt(7 * length)) - 2n;

    if (value > maximumValue) {
      continue;
    }

    const encoded = Buffer.alloc(length);
    let remaining = value;

    for (let index = length - 1; index >= 0; index -= 1) {
      encoded[index] = Number(remaining & 0xffn);
      remaining >>= 8n;
    }

    encoded[0] |= 1 << (8 - length);
    return encoded;
  }

  throw new Error('The WebM metadata is too large to encode.');
}

function readUnsignedInteger(buffer: Buffer, start: number, end: number): number {
  let value = 0n;

  for (let index = start; index < end; index += 1) {
    value = value * 256n + BigInt(buffer[index]);
  }

  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('The WebM timestamp scale is too large.');
  }

  return Number(value);
}

function findInfoElement(buffer: Buffer): EbmlElement {
  const ebmlHeader = readElement(buffer, 0);

  if (ebmlHeader.id !== EBML_HEADER_ID || !Number.isFinite(ebmlHeader.dataEnd)) {
    throw new Error('The recording does not contain a valid WebM header.');
  }

  const segment = readElement(buffer, ebmlHeader.dataEnd);

  if (segment.id !== SEGMENT_ID) {
    throw new Error('The recording does not contain a WebM segment.');
  }

  let offset = segment.dataStart;

  while (offset < buffer.length) {
    const element = readElement(buffer, offset);

    if (element.id === INFO_ID) {
      if (!Number.isFinite(element.dataEnd) || element.dataEnd > buffer.length) {
        throw new Error('The WebM information header is incomplete.');
      }
      return element;
    }

    if (element.unknownSize || !Number.isFinite(element.dataEnd)) {
      break;
    }

    offset = element.dataEnd;
  }

  throw new Error('The recording does not contain WebM information metadata.');
}

export function addWebmDurationMetadata(buffer: Buffer, durationMs: number): Buffer {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new Error('The recording duration must be greater than zero.');
  }

  const info = findInfoElement(buffer);
  let timestampScale = DEFAULT_TIMESTAMP_SCALE_NS;
  let duration: EbmlElement | null = null;
  let insertionOffset = info.dataStart;
  let offset = info.dataStart;

  while (offset < info.dataEnd) {
    const element = readElement(buffer, offset);

    if (!Number.isFinite(element.dataEnd) || element.dataEnd > info.dataEnd) {
      throw new Error('The WebM information metadata is invalid.');
    }

    if (element.id === TIMESTAMP_SCALE_ID) {
      timestampScale = readUnsignedInteger(buffer, element.dataStart, element.dataEnd);
      insertionOffset = element.dataEnd;
    } else if (element.id === DURATION_ID) {
      duration = element;
    }

    offset = element.dataEnd;
  }

  if (timestampScale <= 0) {
    throw new Error('The WebM timestamp scale is invalid.');
  }

  const durationTicks = (durationMs * DEFAULT_TIMESTAMP_SCALE_NS) / timestampScale;

  if (duration) {
    const durationBytes = duration.dataEnd - duration.dataStart;
    const result = Buffer.from(buffer);

    if (durationBytes === 4) {
      result.writeFloatBE(durationTicks, duration.dataStart);
    } else if (durationBytes === 8) {
      result.writeDoubleBE(durationTicks, duration.dataStart);
    } else {
      throw new Error('The WebM duration metadata has an unsupported size.');
    }

    return result;
  }

  const durationValue = Buffer.alloc(8);
  durationValue.writeDoubleBE(durationTicks);
  const durationElement = Buffer.concat([
    Buffer.from([0x44, 0x89, 0x88]),
    durationValue
  ]);
  const updatedInfo = Buffer.concat([
    buffer.subarray(info.dataStart, insertionOffset),
    durationElement,
    buffer.subarray(insertionOffset, info.dataEnd)
  ]);

  return Buffer.concat([
    buffer.subarray(0, info.sizeStart),
    encodeElementSize(updatedInfo.length),
    updatedInfo,
    buffer.subarray(info.dataEnd)
  ]);
}

export async function rewriteWebmMetadata(filePath: string, durationMs: number): Promise<void> {
  const rewritePath = `${filePath}${WEBM_METADATA_REWRITE_SUFFIX}`;
  const source = await open(filePath, 'r');
  let destination: Awaited<ReturnType<typeof open>> | null = null;

  try {
    await unlink(rewritePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    });
    destination = await open(rewritePath, 'wx');

    const headerBuffer = Buffer.alloc(HEADER_READ_BYTES);
    const headerRead = await source.read(headerBuffer, 0, headerBuffer.length, 0);

    if (headerRead.bytesRead === 0) {
      throw new Error('The recording file is empty.');
    }

    const updatedHeader = addWebmDurationMetadata(
      headerBuffer.subarray(0, headerRead.bytesRead),
      durationMs
    );
    await destination.writeFile(updatedHeader);

    const copyBuffer = Buffer.allocUnsafe(COPY_BUFFER_BYTES);
    let sourcePosition = headerRead.bytesRead;

    while (true) {
      const result = await source.read(copyBuffer, 0, copyBuffer.length, sourcePosition);

      if (result.bytesRead === 0) {
        break;
      }

      await destination.writeFile(copyBuffer.subarray(0, result.bytesRead));
      sourcePosition += result.bytesRead;
    }

    await destination.sync();
    await destination.close();
    destination = null;
    await source.close();
    await rename(rewritePath, filePath);
  } catch (error) {
    await destination?.close().catch(() => undefined);
    await source.close().catch(() => undefined);
    await unlink(rewritePath).catch(() => undefined);
    throw error;
  }
}
