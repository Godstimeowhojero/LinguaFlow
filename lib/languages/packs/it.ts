import type { LanguagePack } from '@/lib/languages/types';

/**
 * Italian — stub pack (data only). Selectable in onboarding; lessons/phonemes
 * are added later. Home/Progress render friendly empty states until then.
 */
export const it: LanguagePack = {
  id: 'it',
  name: 'Italian',
  flag: '🇮🇹',
  learners: '4M learners',
  azureLocaleDefault: 'it-IT',
  teacherGreeting: 'Ciao! Sono il tuo coach. Tocca una parola per ascoltarla e poi prova tu.',
  accents: [
    {
      id: 'it-IT',
      name: 'Standard',
      azureLocale: 'it-IT',
      ttsVoice: 'it-IT-ElsaNeural',
      flag: '🇮🇹',
    },
  ],
  focusPhonemes: [],
  lessons: [],
};
