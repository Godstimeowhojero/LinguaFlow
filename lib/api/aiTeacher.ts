import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import type { Correction } from '@/types';

export interface AITeacherTurn {
  role: 'user' | 'assistant';
  content: string;
}

/** Grounds the AI Teacher's answer in what the learner is currently practicing. */
export interface AITeacherContext {
  exercisePrompt?: string;
  referenceText?: string;
  transcript?: string;
  corrections?: Correction[];
}

export interface AITeacherReply {
  reply: string;
}

/**
 * AI Teacher (Claude via the `ai-teacher` edge function) — explains vocabulary
 * and grammar, answers learner questions, and encourages, grounded in the
 * learner's current exercise when `context` is given. Returns a canned reply
 * when Supabase isn't configured so the UI is demonstrable offline.
 */
export async function askAITeacher(params: {
  languageId: string;
  accentId?: string;
  context?: AITeacherContext;
  history: AITeacherTurn[];
  message: string;
}): Promise<AITeacherReply> {
  if (!isSupabaseConfigured) {
    return {
      reply:
        "Great question! (Connect Supabase + the ai-teacher function to get real answers from me.) Keep practicing — you're doing wonderfully!",
    };
  }

  const { data, error } = await supabase.functions.invoke<AITeacherReply>('ai-teacher', {
    body: {
      language_id: params.languageId,
      accent_id: params.accentId,
      context: params.context && {
        exercise_prompt: params.context.exercisePrompt,
        reference_text: params.context.referenceText,
        transcript: params.context.transcript,
        corrections: params.context.corrections,
      },
      history: params.history,
      message: params.message,
    },
  });
  if (error) throw error;
  if (!data) throw new Error('AI Teacher failed: empty response');
  return data;
}
