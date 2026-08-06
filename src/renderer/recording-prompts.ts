export const RECORDING_PROMPT_POOL = [
  'A favourite memory together',
  'How you met the couple',
  'What makes them a great team',
  'Something you admire about them',
  'A little marriage advice',
  'A wish for their future',
  'A story that still makes you laugh',
  'The couple in three words',
  'Something they should never forget',
  'Where you hope they are in ten years',
  'A toast to the newlyweds',
  'A message for their future selves'
] as const;

const PROMPTS_PER_SESSION = 3;

export function drawRecordingPrompts(
  random: () => number = Math.random,
  excludedPrompts: readonly string[] = []
): string[] {
  const excluded = new Set(excludedPrompts);
  const availablePrompts = RECORDING_PROMPT_POOL.filter(
    (prompt) => !excluded.has(prompt)
  );
  const candidates =
    availablePrompts.length >= PROMPTS_PER_SESSION
      ? [...availablePrompts]
      : [...RECORDING_PROMPT_POOL];

  for (let index = 0; index < PROMPTS_PER_SESSION; index += 1) {
    const remaining = candidates.length - index;
    const selectedIndex =
      index + Math.min(remaining - 1, Math.floor(random() * remaining));
    [candidates[index], candidates[selectedIndex]] = [
      candidates[selectedIndex],
      candidates[index]
    ];
  }

  return candidates.slice(0, PROMPTS_PER_SESSION);
}

export function reshuffleRecordingPrompts(
  currentPrompts: readonly string[],
  lockedPrompts: readonly string[],
  random: () => number = Math.random
): string[] {
  const locked = new Set(lockedPrompts);

  if (currentPrompts.every((prompt) => locked.has(prompt))) {
    return [...currentPrompts];
  }

  const replacements = drawRecordingPrompts(random, currentPrompts);
  let replacementIndex = 0;

  return currentPrompts.map((prompt) => {
    if (locked.has(prompt)) {
      return prompt;
    }

    const replacement = replacements[replacementIndex];
    replacementIndex += 1;
    return replacement ?? prompt;
  });
}
