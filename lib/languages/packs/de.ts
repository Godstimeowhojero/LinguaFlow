import type { LanguagePack } from '@/lib/languages/types';

/**
 * German — stub pack (data only). Selectable in onboarding; lessons/phonemes
 * are added later. Home/Progress render friendly empty states until then.
 */
export const de: LanguagePack = {
  id: 'de',
  name: 'German',
  flag: '🇩🇪',
  learners: '8M learners',
  azureLocaleDefault: 'de-DE',
  teacherGreeting: 'Hallo! Ich bin dein Coach. Tippe auf ein Wort, um es zu hören, und sprich es nach.',
  accents: [
    {
      id: 'de-DE',
      name: 'Standard',
      azureLocale: 'de-DE',
      ttsVoice: 'de-DE-KatjaNeural',
      flag: '🇩🇪',
    },
  ],
  focusPhonemes: [],
  lessons: [],
};
