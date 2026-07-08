import type { LanguagePack } from '@/lib/languages/types';

/**
 * English with three target accents (American, British, Canadian).
 * Focus phonemes are the classic ESL trouble sounds.
 */
export const en: LanguagePack = {
  id: 'en',
  name: 'English',
  flag: '🇬🇧',
  learners: '14M learners',
  azureLocaleDefault: 'en-US',
  teacherGreeting: "Hi! I'm your coach. Tap any word to hear it, then try it yourself.",
  accents: [
    {
      id: 'en-US',
      name: 'American',
      azureLocale: 'en-US',
      ttsVoice: 'en-US-JennyNeural',
      flag: '🇺🇸',
    },
    {
      id: 'en-GB',
      name: 'British',
      azureLocale: 'en-GB',
      ttsVoice: 'en-GB-SoniaNeural',
      flag: '🇬🇧',
    },
    {
      id: 'en-CA',
      name: 'Canadian',
      azureLocale: 'en-CA',
      ttsVoice: 'en-CA-ClaraNeural',
      flag: '🇨🇦',
    },
  ],
  focusPhonemes: [
    {
      symbol: 'th',
      label: "voiced 'th' as in 'this'",
      example: 'this',
      drill: 'This brother and those mothers gather together.',
    },
    {
      symbol: 'θ',
      label: "unvoiced 'th' as in 'think'",
      example: 'think',
      drill: 'I think three thin thieves thanked them.',
    },
    {
      symbol: 'r',
      label: "the American/rhotic 'r'",
      example: 'red',
      drill: 'Rory rarely runs around the red barn.',
    },
    {
      symbol: 'v',
      label: "'v' vs 'w'",
      example: 'very',
      drill: 'Victor voted for the very lovely view.',
    },
    {
      symbol: 'l',
      label: "clear vs dark 'l'",
      example: 'little',
      drill: 'Lily will likely call the little yellow ball.',
    },
    {
      symbol: 'æ',
      label: "short 'a' as in 'cat'",
      example: 'cat',
      drill: 'That fat cat sat on a flat black mat.',
    },
  ],
  lessons: [
    {
      key: 'en-daily-warmup',
      title: 'Daily Warm-up',
      category: 'reading',
      difficulty: 'beginner',
      scenarioKey: null,
      exercises: [
        {
          type: 'read_aloud',
          difficulty: 'beginner',
          promptText: 'Read this sentence aloud clearly.',
          referenceText: 'The weather is lovely this morning.',
        },
        {
          type: 'read_aloud',
          difficulty: 'beginner',
          promptText: 'Focus on the "th" sounds.',
          referenceText: 'They think that these three things are theirs.',
        },
        {
          type: 'read_aloud',
          difficulty: 'intermediate',
          promptText: 'Keep a steady rhythm.',
          referenceText: 'Rarely does a red squirrel run right around the road.',
        },
      ],
    },
    {
      key: 'en-cafe',
      title: 'Ordering at a Café',
      category: 'scenario',
      difficulty: 'beginner',
      scenarioKey: 'travel_cafe',
      exercises: [
        {
          type: 'scenario',
          difficulty: 'beginner',
          promptText: 'You are ordering coffee. Say this to the barista.',
          referenceText: "Could I get a large flat white, please? For here.",
        },
        {
          type: 'scenario',
          difficulty: 'intermediate',
          promptText: 'Politely ask about an option.',
          referenceText: 'Do you have any oat milk, and how much would that be?',
        },
      ],
    },
    {
      key: 'en-interview',
      title: 'Job Interview',
      category: 'conversation',
      difficulty: 'advanced',
      scenarioKey: 'business_interview',
      exercises: [
        {
          type: 'scenario',
          difficulty: 'advanced',
          promptText: 'Introduce yourself confidently.',
          referenceText:
            'Thank you for having me. I have five years of experience leading product teams.',
        },
      ],
    },
    {
      key: 'en-quiz-basics',
      title: 'Everyday Vocabulary Quiz',
      category: 'quiz',
      difficulty: 'beginner',
      scenarioKey: null,
      exercises: [
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Which word means the meal you eat in the morning?',
          referenceText: 'I eat breakfast every morning.',
          meta: {
            question: 'Which word means the meal you eat in the morning?',
            choices: ['Dinner', 'Breakfast', 'Supper', 'Snack'],
            answer_index: 1,
            explanation:
              'Breakfast is the first meal of the day — you "break" the overnight "fast".',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Choose the correct sentence.',
          referenceText: 'She goes to work by train.',
          meta: {
            question: 'Choose the correct sentence.',
            choices: [
              'She go to work by train.',
              'She goes to work by train.',
              'She going to work by train.',
            ],
            answer_index: 1,
            explanation: 'With he/she/it, present-tense verbs take an -s: she goes.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'What is the opposite of "expensive"?',
          referenceText: 'The fruit at the market is cheap and fresh.',
          meta: {
            question: 'What is the opposite of "expensive"?',
            choices: ['Cheap', 'Heavy', 'Empty', 'Early'],
            answer_index: 0,
            explanation: 'Cheap means costing little money — the opposite of expensive.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Which phrase politely asks for help?',
          referenceText: 'Could you help me, please?',
          meta: {
            question: 'Which phrase politely asks for help?',
            choices: ['Give me that.', 'Could you help me, please?', 'You must help me now.'],
            answer_index: 1,
            explanation: '"Could you… please?" is the polite way to make a request.',
          },
        },
      ],
    },
  ],
};
