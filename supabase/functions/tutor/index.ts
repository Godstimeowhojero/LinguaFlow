// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders, json } from '../_shared/cors.ts';

/**
 * tutor
 * Body: { language_id, accent_id, scenario_key, history:[{role,content}], message }
 * Conversational language coach (Claude). Replies in the target language and,
 * when helpful, offers ONE more native-like way to phrase the user's message.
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
    const { language_id, accent_id, scenario_key, history = [], message } = body ?? {};
    if (!language_id || !message) return json({ error: 'Missing required fields' }, 400);

    const provider = (Deno.env.get('LLM_PROVIDER') ?? 'mock').toLowerCase();
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');

    if (provider !== 'claude' || !anthropicKey) {
      return json({
        reply:
          "Great — keep going! (Set LLM_PROVIDER=claude and ANTHROPIC_API_KEY to enable the real AI coach.)",
      });
    }

    const system =
      `You are a warm, encouraging language coach helping a learner practice ${language_id}` +
      (accent_id ? ` with a ${accent_id} accent` : '') +
      (scenario_key ? ` in the scenario "${scenario_key}"` : '') +
      `. Reply in the target language, keep replies to 1-3 sentences, and stay in character. ` +
      `Frame any correction positively as a "more native-like" alternative — never say the learner is "wrong". ` +
      `Return STRICT JSON: {"reply": string, "suggestion"?: string} where "suggestion" is one optional ` +
      `more native-like rephrasing of the learner's last message (omit if it was already natural).`;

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
        max_tokens: 400,
        system,
        messages,
        // Stop as soon as the JSON object closes to avoid trailing prose.
        stop_sequences: ['}'],
      }),
    });

    // Degrade gracefully on provider errors (billing, rate limits, outages):
    // the learner sees an encouraging message instead of a raw error.
    if (!resp.ok) {
      console.error(`Anthropic error ${resp.status}: ${await resp.text()}`);
      return json({
        reply: "I'm having a little trouble reaching your coach right now — let's keep practicing, and try again in a moment.",
      });
    }

    const data = await resp.json();
    // Reconstruct the full object: prefill "{" + model continuation + stop "}".
    const continuation = String(data?.content?.[0]?.text ?? '');
    const raw = `{${continuation}}`;

    let parsed: { reply?: string; suggestion?: string } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error('tutor: could not parse model JSON', raw);
    }

    const reply = parsed.reply?.trim();
    return json({
      reply: reply || 'Let’s keep practicing — could you say that again?',
      suggestion: parsed.suggestion?.trim() || undefined,
    });
  } catch (err) {
    console.error('tutor error', err);
    return json({ error: (err as Error).message ?? 'Internal error' }, 500);
  }
});
