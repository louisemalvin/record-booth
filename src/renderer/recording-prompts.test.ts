import { describe, expect, it } from 'vitest';
import {
  drawRecordingPrompts,
  RECORDING_PROMPT_POOL
} from './recording-prompts';

describe('drawRecordingPrompts', () => {
  it('draws three unique prompts from the pool', () => {
    const prompts = drawRecordingPrompts(() => 0.25);
    const promptPool = new Set<string>(RECORDING_PROMPT_POOL);

    expect(prompts).toHaveLength(3);
    expect(new Set(prompts)).toHaveLength(3);
    expect(prompts.every((prompt) => promptPool.has(prompt))).toBe(true);
  });

  it('excludes the previous set when enough alternatives exist', () => {
    const previousPrompts = [...RECORDING_PROMPT_POOL.slice(0, 3)];
    const prompts = drawRecordingPrompts(() => 0, previousPrompts);
    const previousPromptSet = new Set<string>(previousPrompts);

    expect(prompts).toHaveLength(3);
    expect(prompts.every((prompt) => !previousPromptSet.has(prompt))).toBe(true);
  });
});
