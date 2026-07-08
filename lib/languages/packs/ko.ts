import type { LanguagePack } from '@/lib/languages/types';

/**
 * Korean — stub pack (data only). Selectable in onboarding; lessons/phonemes
 * are added later. Home/Progress render friendly empty states until then.
 */
export const ko: LanguagePack = {
  id: 'ko',
  name: 'Korean',
  flag: '🇰🇷',
  learners: '6M learners',
  azureLocaleDefault: 'ko-KR',
  teacherGreeting: '안녕하세요! 저는 여러분의 코치예요. 단어를 눌러서 듣고 따라 말해 보세요.',
  accents: [
    {
      id: 'ko-KR',
      name: 'Standard',
      azureLocale: 'ko-KR',
      ttsVoice: 'ko-KR-SunHiNeural',
      flag: '🇰🇷',
    },
  ],
  focusPhonemes: [],
  lessons: [],
};
