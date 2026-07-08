import type { LanguagePack } from '@/lib/languages/types';

/** French (France). Extend accents later (fr-CA, ...) as data. */
export const fr: LanguagePack = {
  id: 'fr',
  name: 'French',
  flag: '🇫🇷',
  learners: '8M learners',
  azureLocaleDefault: 'fr-FR',
  teacherGreeting: "Bonjour ! Je suis ton coach. Touche un mot pour l'écouter, puis essaie à ton tour.",
  accents: [
    {
      id: 'fr-FR',
      name: 'Parisian',
      azureLocale: 'fr-FR',
      ttsVoice: 'fr-FR-DeniseNeural',
      flag: '🇫🇷',
    },
  ],
  focusPhonemes: [
    {
      symbol: 'r',
      label: "the guttural French 'r'",
      example: 'rouge',
      drill: 'Robert regarde la rivière rouge derrière la gare.',
    },
    {
      symbol: 'u',
      label: "the rounded 'u'",
      example: 'tu',
      drill: 'Tu as vu la lune sur la rue.',
    },
    {
      symbol: 'on',
      label: 'the nasal "on"',
      example: 'bon',
      drill: 'Bon, mon oncle a un long manteau marron.',
    },
    {
      symbol: 'an',
      label: 'the nasal "an"',
      example: 'grand',
      drill: 'Grand-maman mange dans le grand champ.',
    },
    {
      symbol: 'eu',
      label: 'the "eu" vowel',
      example: 'deux',
      drill: 'Deux amoureux veulent un peu de bleu.',
    },
  ],
  lessons: [
    {
      key: 'fr-daily-warmup',
      title: 'Échauffement Quotidien',
      category: 'reading',
      difficulty: 'beginner',
      scenarioKey: null,
      exercises: [
        {
          type: 'read_aloud',
          difficulty: 'beginner',
          promptText: 'Lisez cette phrase à voix haute.',
          referenceText: 'Bonjour, comment allez-vous aujourd’hui ?',
        },
        {
          type: 'read_aloud',
          difficulty: 'intermediate',
          promptText: "Travaillez le 'r' guttural.",
          referenceText: 'Robert regarde la rivière rouge derrière la gare.',
        },
      ],
    },
    {
      key: 'fr-boulangerie',
      title: 'À la Boulangerie',
      category: 'scenario',
      difficulty: 'beginner',
      scenarioKey: 'travel_bakery',
      exercises: [
        {
          type: 'scenario',
          difficulty: 'beginner',
          promptText: 'Commandez à la boulangerie.',
          referenceText: 'Je voudrais une baguette et deux croissants, s’il vous plaît.',
        },
      ],
    },
    {
      key: 'fr-quiz-basics',
      title: 'Quiz de Vocabulaire',
      category: 'quiz',
      difficulty: 'beginner',
      scenarioKey: null,
      exercises: [
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Quel mot désigne le premier repas de la journée ?',
          referenceText: 'Je prends le petit-déjeuner chaque matin.',
          meta: {
            question: 'Quel mot désigne le premier repas de la journée ?',
            choices: ['Le dîner', 'Le petit-déjeuner', 'Le goûter'],
            answer_index: 1,
            explanation: 'Le petit-déjeuner est le premier repas de la journée.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Choisissez la phrase correcte.',
          referenceText: 'Elle va au travail en train.',
          meta: {
            question: 'Choisissez la phrase correcte.',
            choices: ['Elle vont au travail.', 'Elle va au travail.', 'Elle allez au travail.'],
            answer_index: 1,
            explanation: 'Avec il/elle, on utilise la troisième personne du singulier : va.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Quel est le contraire de « cher » ?',
          referenceText: 'Les fruits du marché sont bon marché et frais.',
          meta: {
            question: 'Quel est le contraire de « cher » ?',
            choices: ['Bon marché', 'Lourd', 'Vide'],
            answer_index: 0,
            explanation: '« Bon marché » signifie qui coûte peu d’argent.',
          },
        },
        {
          type: 'quiz',
          difficulty: 'beginner',
          promptText: 'Comment demander de l’aide poliment ?',
          referenceText: 'Pourriez-vous m’aider, s’il vous plaît ?',
          meta: {
            question: 'Comment demander de l’aide poliment ?',
            choices: [
              'Donne-moi ça.',
              'Pourriez-vous m’aider, s’il vous plaît ?',
              'Aide-moi tout de suite.',
            ],
            answer_index: 1,
            explanation: '« Pourriez-vous… s’il vous plaît ? » est la formule polie.',
          },
        },
      ],
    },
  ],
};
