// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

import { corsHeaders, json } from '../_shared/cors.ts';
import { azureAssessment, mockAssessment, type AssessmentCore } from '../_shared/scoring.ts';

/**
 * assess-pronunciation
 * Body: { exercise_id, accent_id, language_id, reference_text, audio_path }
 * - Scores the recording (Azure Pronunciation Assessment, or a mock).
 * - Persists an `attempts` row and updates streak / weak phonemes / progress.
 * - Awards per-attempt XP (deduped server-side by attempt id).
 * - Returns the normalized AssessmentResult (with attempt_id + xp_awarded).
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Missing Authorization header' }, 401);

    // User-scoped client: respects RLS for reads/writes and identifies the user.
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) return json({ error: 'Not authenticated' }, 401);
    const userId = userData.user.id;

    // Service-role client for award_xp only: the function is deliberately not
    // executable by `authenticated` (a client with direct access could mint
    // XP with arbitrary ref_ids), so the award must come through this trusted
    // path with the user id we just verified above.
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const admin = serviceKey
      ? createClient(Deno.env.get('SUPABASE_URL')!, serviceKey)
      : null;

    const body = await req.json();
    const { exercise_id, accent_id, language_id, reference_text, audio_path, duration_seconds } =
      body ?? {};
    if (!exercise_id || !accent_id || !language_id || !reference_text) {
      return json({ error: 'Missing required fields' }, 400);
    }

    // Resolve the Azure locale for this accent (accent id may already be a locale).
    const { data: accent } = await supabase
      .from('accents')
      .select('azure_locale')
      .eq('id', accent_id)
      .maybeSingle();
    const locale = accent?.azure_locale ?? accent_id;

    const provider = (Deno.env.get('SPEECH_PROVIDER') ?? 'mock').toLowerCase();
    const azureKey = Deno.env.get('AZURE_SPEECH_KEY');
    const azureRegion = Deno.env.get('AZURE_SPEECH_REGION');

    let result: AssessmentCore;
    if (provider === 'azure' && azureKey && azureRegion && audio_path) {
      const { data: file, error: dlErr } = await supabase.storage
        .from('recordings')
        .download(audio_path);
      if (dlErr || !file) throw new Error(`Could not download audio: ${dlErr?.message}`);
      const audio = new Uint8Array(await file.arrayBuffer());
      result = await azureAssessment({
        key: azureKey,
        region: azureRegion,
        locale,
        referenceText: reference_text,
        audio,
      });
    } else {
      result = mockAssessment(reference_text, language_id);
    }

    // Persist the attempt (RLS enforces user_id = auth.uid()).
    const { data: attempt, error: insErr } = await supabase
      .from('attempts')
      .insert({
        user_id: userId,
        exercise_id,
        accent_id,
        audio_path: audio_path ?? null,
        transcript: result.transcript,
        accuracy_score: result.accuracy_score,
        fluency_score: result.fluency_score,
        completeness_score: result.completeness_score,
        prosody_score: result.prosody_score,
        overall_score: result.overall_score,
        phonemes: result.phonemes,
        corrections: result.corrections,
        duration_seconds: Number.isFinite(duration_seconds) ? duration_seconds : 0,
      })
      .select('id')
      .single();
    if (insErr) throw insErr;

    // Update streak, weak phonemes, and headline progress via SECURITY DEFINER RPCs.
    const { error: streakErr } = await supabase.rpc('touch_streak', { p_user_id: userId });
    if (streakErr) console.error('touch_streak failed', streakErr.message);

    for (const ph of result.phonemes) {
      await supabase.rpc('upsert_weak_phoneme', {
        p_user_id: userId,
        p_language_id: language_id,
        p_phoneme: ph.phoneme,
        p_score: ph.score,
      });
    }
    await supabase.rpc('recompute_progress', { p_user_id: userId });

    // Per-attempt XP: completion base + score bonus, deduped by attempt id so
    // a retried call can't double-award. XP is an enhancement — a failure
    // must never fail the assessment itself.
    let xpAwarded = 0;
    if (admin) {
      const { data: xp, error: xpErr } = await admin.rpc('award_xp', {
        p_user_id: userId,
        p_amount: 10 + Math.round(result.overall_score / 10),
        p_reason: 'attempt',
        p_ref_id: attempt.id,
      });
      if (xpErr) console.error('award_xp failed', xpErr.message);
      else xpAwarded = xp ?? 0;
    }

    return json({
      attempt_id: attempt.id,
      ...result,
      xp_awarded: xpAwarded,
    });
  } catch (err) {
    console.error('assess-pronunciation error', err);
    return json({ error: (err as Error).message ?? 'Internal error' }, 500);
  }
});
