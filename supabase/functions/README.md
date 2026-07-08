# Supabase Edge Functions

Two Deno functions power the AI features. Secrets live **only** here (never in the
app bundle).

| Function | Purpose | Provider env |
| --- | --- | --- |
| `assess-pronunciation` | Scores a recording (Azure Pronunciation Assessment), persists the attempt, updates streak/weak-phonemes/progress. | `SPEECH_PROVIDER=azure\|mock` |
| `tutor` | Conversational coach (Claude): roleplay + one "more native-like" rephrasing. | `LLM_PROVIDER=claude\|mock` |
| `ai-teacher` | AI Teacher (Claude): explains vocab/grammar, answers questions, gives examples — grounded in the learner's current exercise. Shares the `tutor` provider secrets. | `LLM_PROVIDER=claude\|mock` |
| `text-to-speech` | Native-quality voice playback: synthesizes any word/sentence, content-addressed and cached in the public `tts-cache` bucket so identical audio is generated at most once. **ElevenLabs** (with character alignment for avatar lip sync, cached as `{hash}.json`) or **Azure Neural TTS** (audio only). When `TTS_PROVIDER` is unset it derives from `SPEECH_PROVIDER` for backward compatibility. ElevenLabs failures degrade to Azure (if configured), then to on-device speech. | `TTS_PROVIDER=elevenlabs\|azure\|mock` |

All default to **mock** when the provider isn't set or the key is missing, so the
whole app runs end-to-end before you sign up for ElevenLabs/Azure/Anthropic.

## One-time setup

```bash
# From the repo root, with the Supabase CLI installed and logged in:
supabase link --project-ref <your-project-ref>

# Apply the schema (tables, RLS, storage bucket, seed data, scoring RPCs):
supabase db push        # applies migrations/0001_init.sql
```

## Set secrets

`SUPABASE_URL` and `SUPABASE_ANON_KEY` are injected automatically. Add the rest:

```bash
# Real pronunciation scoring (optional — omit to stay on the mock scorer):
supabase secrets set SPEECH_PROVIDER=azure \
  AZURE_SPEECH_KEY=xxxxxxxx \
  AZURE_SPEECH_REGION=eastus

# Real conversational tutor (optional):
supabase secrets set LLM_PROVIDER=claude \
  ANTHROPIC_API_KEY=sk-ant-xxxx

# Premium voice + lip-sync alignment (optional — omit to use Azure/on-device):
# ELEVENLABS_VOICE_ID is the default voice (eleven_multilingual_v2 auto-detects
# the language); ELEVENLABS_VOICE_IDS optionally overrides per language.
supabase secrets set TTS_PROVIDER=elevenlabs \
  ELEVENLABS_API_KEY=xxxxxxxx \
  ELEVENLABS_VOICE_ID=xxxxxxxx
# supabase secrets set ELEVENLABS_VOICE_IDS='{"ja":"voice-id","ko":"voice-id"}'
```

## Deploy

```bash
supabase functions deploy assess-pronunciation
supabase functions deploy tutor
supabase functions deploy ai-teacher
supabase functions deploy text-to-speech
```

## Notes / limitations
- Azure REST expects **16 kHz mono PCM WAV**. iOS records this natively; Android
  recordings need a transcode step before real Azure scoring works (future phase).
  The mock provider ignores audio content, so Android works in mock mode today.
- `assess-pronunciation` generates the top-3 corrections rule-based from the
  weakest phonemes (free, deterministic). Claude is reserved for the `tutor`
  chat to keep per-attempt cost predictable.
