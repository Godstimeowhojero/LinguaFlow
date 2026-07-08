import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Level } from '@/types';

/**
 * Carries the funnel's selections across the pre-signup onboarding screens
 * (Choose → Commit → Level → … ). Kept in memory only; persisted to the
 * profile at the end of the funnel (the paywall step) via `updateProfile`, so
 * the auth gate doesn't route the user into the tabs before the paywall is
 * seen.
 */
export interface OnboardingState {
  languageId: string | null;
  accentId: string | null;
  goalMinutes: number;
  level: Level;
  setLanguage: (languageId: string, accentId: string) => void;
  setGoal: (minutes: number) => void;
  setLevel: (level: Level) => void;
}

const OnboardingContext = createContext<OnboardingState | undefined>(undefined);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [languageId, setLanguageId] = useState<string | null>(null);
  const [accentId, setAccentId] = useState<string | null>(null);
  const [goalMinutes, setGoalMinutes] = useState(10);
  const [level, setLevel] = useState<Level>('beginner');

  const value = useMemo<OnboardingState>(
    () => ({
      languageId,
      accentId,
      goalMinutes,
      level,
      setLanguage: (nextLanguageId, nextAccentId) => {
        setLanguageId(nextLanguageId);
        setAccentId(nextAccentId);
      },
      setGoal: setGoalMinutes,
      setLevel,
    }),
    [languageId, accentId, goalMinutes, level],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingState {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used within an OnboardingProvider');
  return ctx;
}
