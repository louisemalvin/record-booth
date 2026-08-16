import { constants } from 'node:fs';
import { access, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { DirectoryValidationResult } from '../shared/types';

export async function validateOutputDirectory(
  directory: string
): Promise<DirectoryValidationResult> {
  if (typeof directory !== 'string' || directory.trim().length === 0) {
    return { valid: false, error: 'Choose an output directory before starting the booth.' };
  }

  const resolvedDirectory = path.resolve(directory);
  const testFile = path.join(resolvedDirectory, `.booth-write-test-${randomUUID()}`);

  try {
    const directoryStats = await stat(resolvedDirectory);

    if (!directoryStats.isDirectory()) {
      const error = new Error('The selected output path is not a directory.') as NodeJS.ErrnoException;
      error.code = 'ENOTDIR';
      throw error;
    }

    await access(resolvedDirectory, constants.W_OK);
    await writeFile(testFile, 'Wedding Message Booth write test', { flag: 'wx' });
    await unlink(testFile);
    return { valid: true };
  } catch (error) {
    try {
      await unlink(testFile);
    } catch {
      // The test file may not have been created.
    }

    console.error(`Output directory validation failed for ${resolvedDirectory}.`, error);
    const message = error instanceof Error ? error.message : String(error);
    return {
      valid: false,
      error: `Output folder unavailable: ${message}`
    };
  }
}
