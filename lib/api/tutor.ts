import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';

export interface TutorTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface TutorReply {
  reply: string;
  /** One more native-like way to phrase the user's last message, if relevant. */
  suggestion?: string;
}

/**
 * Conversational tutor (Claude via the `tutor` edge function). Returns a canned
 * reply when Supabase isn't configured so roleplay UI is demonstrable offline.
 */
export async function sendTutorMessage(params: {
  languageId: string;
  accentId: string;
  scenarioKey: string | null;
  history: TutorTurn[];
  message: string;
}): Promise<TutorReply> {
  if (!isSupabaseConfigured) {
    return {
      reply:
        "Nice work! (Connect Supabase + the tutor function to chat with the real AI coach.) Let's keep going — tell me more.",
    };
  }

  const { data, error } = await supabase.functions.invoke<TutorReply>('tutor', {
    body: {
      language_id: params.languageId,
      accent_id: params.accentId,
      scenario_key: params.scenarioKey,
      history: params.history,
      message: params.message,
    },
  });
  if (error) throw error;
  if (!data) throw new Error('Tutor failed: empty response');
  return data;
}
