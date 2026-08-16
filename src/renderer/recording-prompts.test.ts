import { describe, expect, it, vi } from 'vitest';
import {
  drawRecordingPrompts,
  RECORDING_PROMPT_POOL,
  reshuffleRecordingPrompts
} from './recording-prompts';

describe('RECORDING_PROMPT_POOL', () => {
  it('contains 100 distinct questions', () => {
    expect(RECORDING_PROMPT_POOL).toHaveLength(100);
    expect(new Set(RECORDING_PROMPT_POOL)).toHaveLength(100);
  });
});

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

describe('reshuffleRecordingPrompts', () => {
  it('preserves a locked prompt in place and replaces every unlocked prompt', () => {
    const current: string[] = [...RECORDING_PROMPT_POOL.slice(0, 3)];
    const next = reshuffleRecordingPrompts(current, [current[1]], () => 0);

    expect(next[1]).toBe(current[1]);
    expect(next[0]).not.toBe(current[0]);
    expect(next[2]).not.toBe(current[2]);
    expect(next.every((prompt) => next.indexOf(prompt) === next.lastIndexOf(prompt))).toBe(
      true
    );
    expect(next.filter((prompt) => current.includes(prompt))).toEqual([current[1]]);
  });

  it('preserves multiple locked prompts while replacing the remaining row', () => {
    const current: string[] = [...RECORDING_PROMPT_POOL.slice(0, 3)];
    const next = reshuffleRecordingPrompts(
      current,
      [current[0], current[2]],
      () => 0.5
    );

    expect(next[0]).toBe(current[0]);
    expect(next[1]).not.toBe(current[1]);
    expect(next[2]).toBe(current[2]);
  });

  it('returns the same prompt order without drawing when every row is locked', () => {
    const current: string[] = [...RECORDING_PROMPT_POOL.slice(0, 3)];
    const random = vi.fn(() => 0);

    expect(reshuffleRecordingPrompts(current, current, random)).toEqual(current);
    expect(random).not.toHaveBeenCalled();
  });
});
