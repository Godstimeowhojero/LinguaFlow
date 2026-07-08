// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders, json } from '../_shared/cors.ts';

/**
 * ai-teacher
 * Body: { language_id, accent_id?, context?: { exercise_prompt?, reference_text?,
 *         transcript?, corrections?: {target,issue,tip}[] }, history:[{role,content}], message }
 * A friendly, patient, encouraging, professional language teacher: explains
 * vocabulary/grammar, answers questions, gives examples, and stays warm and
 * motivating. Grounded in the learner's current exercise when context is given.
 * Falls back to a canned reply when LLM_PROVIDER !== 'claude'.
 */
const MODEL = 'claude-sonnet-5';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) return json({ error: 'Not authenticated' }, 401);

    const body = await req.json();
    const { language_id, accent_id, context, history = [], message } = body ?? {};
    if (!language_id || !message) return json({ error: 'Missing required fields' }, 400);

    const provider = (Deno.env.get('LLM_PROVIDER') ?? 'mock').toLowerCase();
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');

    if (provider !== 'claude' || !anthropicKey) {
      return json({
        reply:
          "Great question! (Set LLM_PROVIDER=claude and ANTHROPIC_API_KEY to enable the real AI Teacher.) Keep practicing — you're doing great!",
      });
    }

    const contextLines: string[] = [];
    if (context?.exercise_prompt) contextLines.push(`Current exercise: "${context.exercise_prompt}"`);
    if (context?.reference_text) contextLines.push(`Reference sentence: "${context.reference_text}"`);
    if (context?.transcript) contextLines.push(`What the learner said: "${context.transcript}"`);
    if (Array.isArray(context?.corrections) && context.corrections.length > 0) {
      const notes = context.corrections.map((c: any) => `${c.target}: ${c.issue}`).join('; ');
      contextLines.push(`Feedback already given: ${notes}`);
    }

    const system =
      `You are the AI Teacher for LinguaFlow, a ${language_id} learning app` +
      (accent_id ? ` (target accent: ${accent_id})` : '') +
      `. You are a friendly, patient, encouraging, professional, and motivating language ` +
      `tutor — never a generic chatbot. Explain vocabulary and grammar clearly, answer the ` +
      `learner's questions directly, and include at least one concrete example whenever you ` +
      `explain a rule or word. Always encourage effort and frame corrections positively — ` +
      `never tell the learner they are "wrong". Keep replies conversational and short ` +
      `(2-5 sentences). Reply in English (the app's language) and wrap any target-language ` +
      `words or example sentences in quotes.` +
      (contextLines.length > 0
        ? `\n\nContext from the learner's current lesson:\n${contextLines.join('\n')}`
        : '') +
      `\n\nReturn STRICT JSON: {"reply": string}.`;

    const messages = [
      ...history.map((m: any) => ({ role: m.role, content: String(m.content) })),
      { role: 'user', content: String(message) },
      // Prefill the assistant turn with an open brace so Claude is forced to
      // continue valid JSON — far more reliable than asking for JSON in prose.
      { role: 'assistant', content: '{' },
    ];

    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 500,
        system,
        messages,
        stop_sequences: ['}'],
      }),
    });

    // Degrade gracefully on provider errors (billing, rate limits, outages):
    // the learner sees an encouraging message instead of a raw error.
    if (!resp.ok) {
      console.error(`Anthropic error ${resp.status}: ${await resp.text()}`);
      return json({
        reply:
          "I'm having a little trouble connecting right now — let's keep practicing, and ask me again in a moment.",
      });
    }

    const data = await resp.json();
    // Reconstruct the full object: prefill "{" + model continuation + stop "}".
    const continuation = String(data?.content?.[0]?.text ?? '');
    const raw = `{${continuation}}`;

    let parsed: { reply?: string } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error('ai-teacher: could not parse model JSON', raw);
    }

    const reply = parsed.reply?.trim();
    return json({
      reply: reply || "Good question — let's come back to that in a moment. In the meantime, keep practicing!",
    });
  } catch (err) {
    console.error('ai-teacher error', err);
    return json({ error: (err as Error).message ?? 'Internal error' }, 500);
  }
});
