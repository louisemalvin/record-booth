export const RECORDING_PROMPT_POOL = [
  'What’s your favourite memory with them?',
  'How did you first meet them?',
  'When did you know they were right for each other?',
  'What makes them a great team?',
  'What do they bring out in each other?',
  'What do you admire most about them?',
  'What’s a small thing you love about their relationship?',
  'What’s a moment that sums them up as a couple?',
  'What’s a story that still makes you laugh?',
  'What’s something about them that might surprise people?',
  'What have you learned from their relationship?',
  'What’s one thing you hope never changes about them?',
  'What should they always make time for?',
  'What’s your best marriage advice for them?',
  'What’s your wish for their marriage?',
  'What will you remember about today?',
  'What should they remember about today?',
  'What was your favourite moment from today?',
  'What do you think they’ll laugh about when they remember today?',
  'Where do you hope life takes them?',
  'What’s a story their future family should hear?',
  'What would you say in a toast?',
  'What should they hear on their first anniversary?',
  'What adventure should they take together?',
  'What tradition should they start?',
  'What are you looking forward to sharing with them next?',
  'What can they always count on you for?',
  'What was your first impression of the couple?',
  'What is your favourite thing about each of them?',
  'When have you seen them at their happiest?',
  'What is the kindest thing you have seen one do for the other?',
  'Which of them is more likely to plan a surprise?',
  'Which of them is more likely to make the other laugh?',
  'What is their funniest shared habit?',
  'What song always makes you think of them?',
  'What place reminds you most of them?',
  'What meal should they learn to cook together?',
  'What hobby should they try as a married couple?',
  'What should their next big adventure be?',
  'Where should they travel for an anniversary?',
  'What tiny joy do you hope fills their everyday life?',
  'What do you hope their home always feels like?',
  'What do you hope they celebrate ten years from now?',
  'What will make them wonderful partners for life?',
  'What strength does each person bring to the marriage?',
  'How do they make the people around them feel?',
  'What is something they do better together?',
  'What do you think is their secret ingredient?',
  'What is the best lesson they have already taught each other?',
  'What challenge have you seen them overcome together?',
  'What moment made you believe in their relationship?',
  'What is your proudest memory of either of them?',
  'What childhood story should their partner know?',
  'What family story deserves to be passed down?',
  'What is a moment with them you will never forget?',
  'What is the best trip you have shared with them?',
  'What is the funniest thing that has happened with them?',
  'What harmless argument do you think they will have forever?',
  'Who is more likely to be late?',
  'Who is more likely to start dancing first?',
  'Who is more likely to cry at a film?',
  'Who gives the better directions?',
  'Who is more likely to bring home a stray animal?',
  'What household job should each of them claim?',
  'What game should they never play against each other?',
  'What is their ideal lazy Sunday?',
  'What would their perfect date night look like?',
  'What should they do whenever life feels too busy?',
  'What should they promise to keep laughing about?',
  'What should they never go to bed worried about?',
  'What is the best way for them to celebrate small wins?',
  'What everyday ritual should they protect?',
  'What is one rule for a happy home?',
  'What is one secret to being a good teammate?',
  'What does lasting love mean to you?',
  'What have they shown you about love?',
  'What makes their relationship feel special?',
  'What do you hope they always see in each other?',
  'What compliment should they hear more often?',
  'What are you grateful to each of them for?',
  'How have they changed your life?',
  'How have they made your community better?',
  'What do you value most about their friendship?',
  'What quality do they share?',
  'What difference between them makes them stronger?',
  'How would you describe them in three words?',
  'What three words should define their marriage?',
  'What would the title of their love story be?',
  'If their relationship were a film, what kind would it be?',
  'What fictional couple are they most like?',
  'What animal best represents them as a team?',
  'What superpower should they have as a couple?',
  'What trophy would they win together?',
  'What would their couple catchphrase be?',
  'What should they name a boat together?',
  'What should future them thank present them for?',
  'What message should they replay on a difficult day?',
  'What do you want them to remember when they are old?',
  'What do you hope they are still doing at eighty?',
  'Finish this sentence: love is...'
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
