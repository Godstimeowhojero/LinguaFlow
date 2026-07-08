import { useCallback, useEffect, useRef, useState } from 'react';

import type { AvatarReaction, AvatarState, Emotion } from '@/lib/avatar/types';

/**
 * The avatar's state machine. Continuous inputs (speaking/listening/thinking)
 * are derived facts passed in on every render; transient reactions (score
 * feedback, milestones, errors) are pushed imperatively via `react()` and
 * override everything until their hold expires.
 *
 * Priority: reaction > listening > thinking > speaking > idle.
 * (Listening beats thinking/speaking because the mic being live is the one
 * state the user must never be confused about.)
 */
export function useAvatarState(inputs: {
  isSpeaking: boolean;
  isListening: boolean;
  isThinking: boolean;
}): { state: AvatarState; emotion: Emotion; react: (reaction: AvatarReaction) => void } {
  const [reaction, setReaction] = useState<AvatarReaction | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const react = useCallback((next: AvatarReaction) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setReaction(next);
    timerRef.current = setTimeout(() => setReaction(null), next.holdMs);
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  let state: AvatarState;
  let emotion: Emotion = 'neutral';
  if (reaction) {
    state = reaction.state;
    emotion = reaction.emotion;
  } else if (inputs.isListening) {
    state = 'listening';
  } else if (inputs.isThinking) {
    state = 'thinking';
  } else if (inputs.isSpeaking) {
    state = 'speaking';
  } else {
    state = 'idle';
  }

  return { state, emotion, react };
}
