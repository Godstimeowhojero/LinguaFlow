/**
 * Teacher-avatar domain types. The renderer contract at the bottom is the
 * provider-swap seam: TeacherAvatar2D (procedural), TeacherAvatar3D (GLB via
 * R3F/expo-gl), or any future renderer implement exactly this — swapping
 * avatar tech never touches the screens or the state machine.
 */

export type AvatarState =
  | 'idle'
  | 'speaking'
  | 'listening'
  | 'thinking'
  | 'happy'
  | 'encouraging'
  | 'celebrating'
  | 'error';

export type Emotion = 'neutral' | 'happy' | 'excited' | 'warm' | 'concerned';

/** The 15 Oculus viseme names, matching the Ready Player Me GLB's morph
 * targets exactly (viseme_sil, viseme_PP, … viseme_U). */
export const VISEMES = [
  'sil',
  'PP',
  'FF',
  'TH',
  'DD',
  'kk',
  'CH',
  'SS',
  'nn',
  'RR',
  'aa',
  'E',
  'I',
  'O',
  'U',
] as const;
export type VisemeName = (typeof VISEMES)[number];

/** One viseme held over [start, end) seconds of the audio. */
export interface VisemeKeyframe {
  viseme: VisemeName;
  start: number;
  end: number;
}

/** ElevenLabs character alignment (the with-timestamps response shape,
 * cached as {hash}.json beside the audio in tts-cache). */
export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/**
 * Live speech feed a renderer consumes to animate the mouth.
 * `getTimeSeconds()` must be cheap and synchronous — the 3D renderer calls it
 * every frame (it reads expo-audio's `player.currentTime` property, or a
 * Date.now() clock for the on-device speech fallback).
 */
export interface AvatarSpeechFeed {
  isSpeaking: boolean;
  timeline: VisemeKeyframe[] | null;
  getTimeSeconds(): number | null;
}

/** Transient reaction (score feedback, milestone, failure) that temporarily
 * overrides the derived state — see useAvatarState's priority order. */
export interface AvatarReaction {
  state: AvatarState;
  emotion: Emotion;
  holdMs: number;
}

/** The renderer contract — every avatar renderer takes exactly these props. */
export interface TeacherAvatarRendererProps {
  state: AvatarState;
  emotion: Emotion;
  speech?: AvatarSpeechFeed;
  size?: number;
}
