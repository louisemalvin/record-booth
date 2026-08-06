import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';

function probeRecording(filename) {
  return new Promise((resolve, reject) => {
    const process = spawn(
      'ffprobe',
      [
        '-v',
        'error',
        '-count_packets',
        '-show_entries',
        'stream=codec_type,codec_name,nb_read_packets:format=size',
        '-of',
        'json',
        filename
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let output = '';
    let errorOutput = '';

    process.stdout.setEncoding('utf8');
    process.stderr.setEncoding('utf8');
    process.stdout.on('data', (chunk) => {
      output += chunk;
    });
    process.stderr.on('data', (chunk) => {
      errorOutput += chunk;
    });
    process.on('error', reject);
    process.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(errorOutput.trim() || `ffprobe exited with code ${code}`));
        return;
      }

      try {
        resolve(JSON.parse(output));
      } catch (error) {
        reject(error);
      }
    });
  });
}

const requestedDirectory = process.argv[2];

if (!requestedDirectory) {
  console.error('Usage: npm run verify:recordings -- /path/to/recordings');
  process.exitCode = 2;
} else {
  const directory = path.resolve(requestedDirectory);

  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const recordings = entries
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.webm'))
      .map((entry) => path.join(directory, entry.name))
      .sort();

    if (recordings.length === 0) {
      throw new Error(`No WebM recordings found in ${directory}`);
    }

    let failed = 0;

    for (const recording of recordings) {
      try {
        const probe = await probeRecording(recording);
        const videoPackets = (probe.streams ?? [])
          .filter((stream) => stream.codec_type === 'video')
          .reduce((total, stream) => total + Number(stream.nb_read_packets ?? 0), 0);
        const audioPackets = (probe.streams ?? [])
          .filter((stream) => stream.codec_type === 'audio')
          .reduce((total, stream) => total + Number(stream.nb_read_packets ?? 0), 0);
        const size = Number(probe.format?.size);
        const isValid =
          videoPackets > 0 &&
          audioPackets > 0 &&
          videoPackets >= audioPackets * 0.45 &&
          Number.isFinite(size) &&
          size > 0;

        if (!isValid) {
          failed += 1;
          console.error(
            `FAIL ${path.basename(recording)}: ${videoPackets} video packets, ${audioPackets} audio packets`
          );
        } else {
          console.info(
            `PASS ${path.basename(recording)}: ${videoPackets} video packets, ${audioPackets} audio packets, ${(size / 1_000_000).toFixed(1)} MB`
          );
        }
      } catch (error) {
        failed += 1;
        console.error(
          `FAIL ${path.basename(recording)}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    console.info(`${recordings.length - failed}/${recordings.length} recordings passed.`);

    if (failed > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
