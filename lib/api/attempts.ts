import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { buildMockAssessment } from '@/lib/api/mockAssessment';
import { isSupabaseConfigured } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import type { AssessmentResult, Attempt } from '@/types';

const BUCKET = 'recordings';

/** Read a recorded file into bytes for upload. `expo-file-system`'s `File`
 * constructor calls a native-only `validatePath()` that doesn't exist on
 * web, so the recorded uri (a browser-managed `blob:` url there) is read via
 * `fetch` instead — the standard way to pull bytes out of a blob url. */
async function readBytes(uri: string): Promise<Uint8Array> {
  if (Platform.OS === 'web') {
    const resp = await fetch(uri);
    return new Uint8Array(await resp.arrayBuffer());
  }
  return new File(uri).bytes();
}

/**
 * Upload a recording to the user's private folder and return its storage path.
 * Path is prefixed with the user id so Storage RLS policies apply. Web
 * records `audio/webm` (see SPEECH_RECORDING_OPTIONS.web), not wav.
 */
export async function uploadRecording(userId: string, uri: string): Promise<string> {
  const bytes = await readBytes(uri);
  const isWeb = Platform.OS === 'web';
  const path = `${userId}/${Date.now()}.${isWeb ? 'webm' : 'wav'}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
    contentType: isWeb ? 'audio/webm' : 'audio/wav',
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export interface AssessParams {
  exerciseId: string;
  accentId: string;
  languageId: string;
  referenceText: string;
  audioUri: string;
  durationSeconds: number;
}

/**
 * Score a recording. When Supabase is configured, uploads the audio and calls
 * the assess-pronunciation edge function (Azure or server-side mock). Otherwise
 * returns a local mock so the UI is demonstrable before the backend exists.
 */
export async function assessAttempt(params: AssessParams): Promise<AssessmentResult> {
  if (!isSupabaseConfigured) {
    return buildMockAssessment(params.referenceText, params.languageId);
  }

  const audioPath = await uploadRecording(await currentUserId(), params.audioUri);

  const { data, error } = await supabase.functions.invoke<AssessmentResult>(
    'assess-pronunciation',
    {
      body: {
        exercise_id: params.exerciseId,
        accent_id: params.accentId,
        language_id: params.languageId,
        reference_text: params.referenceText,
        audio_path: audioPath,
        duration_seconds: params.durationSeconds,
      },
    },
  );
  if (error) throw error;
  if (!data) throw new Error('Assessment failed: empty response');
  return data;
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Not authenticated');
  return data.user.id;
}

export async function getRecentAttempts(userId: string, limit = 20): Promise<Attempt[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('attempts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as Attempt[];
}
