import type { LanguagePack } from '@/lib/languages/types';

/**
 * Japanese — stub pack (data only). Selectable in onboarding; lessons/phonemes
 * are added later. Home/Progress render friendly empty states until then.
 */
export const ja: LanguagePack = {
  id: 'ja',
  name: 'Japanese',
  flag: '🇯🇵',
  learners: '7M learners',
  azureLocaleDefault: 'ja-JP',
  teacherGreeting: 'こんにちは！コーチです。単語をタップして聞いて、まねして言ってみましょう。',
  accents: [
    {
      id: 'ja-JP',
      name: 'Standard',
      azureLocale: 'ja-JP',
      ttsVoice: 'ja-JP-NanamiNeural',
      flag: '🇯🇵',
    },
  ],
  focusPhonemes: [],
  lessons: [],
};
