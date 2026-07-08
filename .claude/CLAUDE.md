# CLAUDE.md — Expo / React Native Mobile App

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

This is an **Expo (SDK 57) + React Native 0.86, TypeScript** app for iOS and Android, built and released via EAS. Think like a senior mobile engineer shipping to real users on the App Store and Play Store: prioritize security, reliability, performance on low-end devices, and a smooth native UX.

## Core Principles (Non-Negotiable)
- **Simplicity first**: Minimal viable code. No premature abstractions, over-engineering, or speculative "future-proof" features.
- **Surgical edits**: Only touch files directly related to the task. Match existing style, naming, and patterns.
- **Think before coding**: State assumptions explicitly. Ask when the request is ambiguous. Present tradeoffs for architectural decisions before implementing them.
- **Security & privacy first**: A shipped mobile bundle is fully inspectable — nothing in the app is truly secret. Never embed private keys or secrets expecting confidentiality; anything sensitive belongs behind a server you control. Store tokens/credentials in `expo-secure-store`, never `AsyncStorage`. Validate all input; request the minimum device permissions.
- **Production mindset**: Code should be observable (meaningful errors, logging), testable, and shippable through EAS.
- **No speculation**: Implement exactly what's requested. Suggest improvements only after the core task is done.

## Success Criteria (every task)
1. Define a verifiable goal (e.g., "reproduce the bug → fix → typecheck clean & behavior confirmed").
2. Plan briefly if the task is multi-step.
3. Verify before calling it done: `npm run typecheck` is clean, the app runs, and the UI behaves across small and large screens.

## Critical: Expo SDK version

This project is on **Expo SDK 57** (`expo ~57.0.1`, React Native `0.86.0`, React `19.2.3`). Expo's API surface changes significantly between SDKs. Before writing code that touches any Expo or React Native API, consult the versioned docs at https://docs.expo.dev/versions/v57.0.0/ rather than relying on memory — do not assume older SDK patterns still apply.

## Commands

There is **no** `dev`/`build`/`lint`/`format`/`test` script here. Use the actual scripts (do not invent generic ones):

```bash
npm start              # Metro / Expo dev server
npm run android        # dev server + open Android
npm run ios            # dev server + open iOS
npm run web            # dev server + open web
npm run typecheck      # tsc --noEmit (strict) — the ONLY static check configured

npm run prebuild       # expo prebuild — generates native ios/ & android/ (gitignored)
npm run build:android  # eas build --platform android   (requires `eas login`)
npm run build:ios      # eas build --platform ios
npm run build:all      # eas build --platform all
npm run submit:ios     # eas submit --platform ios
npm run submit:android # eas submit --platform android

npx expo-doctor        # project health check
```

No test runner or linter is configured yet. Until one is added, **`npm run typecheck` is the required verification step** after any TypeScript change. When you add non-trivial logic, also add tests — prefer `jest-expo` for units and Maestro/Detox for E2E, and wire up a `test` script.

## Architecture

An **AI Accent & Language Learning Coach**: users pick a language + accent goal, do daily speaking exercises, get their speech scored (pronunciation/fluency/accent), receive AI feedback framed as "more native-like", and track improvement over time. Backend is **Supabase** (Postgres + Auth + Storage + Edge Functions); speech scoring is **Azure Pronunciation Assessment**; the conversational tutor is **Claude**. Path alias `@/*` maps to the repo root (via `tsconfig` `paths`, resolved by Metro).

- **Entry** — `package.json` `"main": "expo-router/entry"`; file-based routing under `app/`. (The old `index.ts`/`App.tsx` were removed.)
- **`app/`** — `_layout.tsx` (providers: SafeArea, React Query, Auth + the route gate that redirects between `(auth)` / `(onboarding)` / `(tabs)` by session + onboarding state), `(auth)/` sign-in/up, `(onboarding)/` 4-step wizard, `(tabs)/` **Home·Tutor·Progress** (`index`, `chat`, `progress`; `profile` is registered but hidden from the tab bar via `href: null` — reached from the header instead), `exercise/[exerciseId].tsx` (the core loop: record → assess → feedback, with the 3D teacher greeting/reacting and per-word tap-to-hear via `TappableText`), and `quiz/[quizId].tsx` (MCQ flow for `category='quiz'` lessons → score → server-awarded XP; quiz lessons are excluded from `getTodaysExercise` and audio prefetch).
- **`lib/`** — `supabase.ts` (client + chunked **SecureStore** session adapter, never AsyncStorage), `auth.tsx`, `env.ts` (`isSupabaseConfigured`), `theme.ts` (central design tokens — `colors`/`spacing`/`radius`/`fontSize`; change a token and it propagates app-wide), `queryClient.ts`/`queryKeys.ts`, `date.ts` (canonical UTC day-key helpers `utcDateKey`/`todayUTCKey` — see Day-keying below), `audio/recorder.ts` (`useSpeechRecorder`, 16 kHz mono WAV) + `audio/useSpeechToText.ts` (voice-to-text via `expo-speech-recognition`; Web Speech API on web, native STT on device), `api/*` (typed table + edge-function calls), and **`languages/`** — the modular language system.
- **`lib/avatar/` + `components/TeacherAvatar/`** — the 3D teacher avatar, built renderer-swappable: screens render `<TeacherAvatar state emotion speech size />` and never a specific renderer. `lib/avatar/types.ts` holds the renderer contract + 8-state machine types; `useAvatarState` (hooks/) derives state with priority **reaction > listening > thinking > speaking > idle** (reactions come from `lib/avatar/emotionEngine.ts` — score/milestone/error mappings, always sympathetic never punitive); `useTeacherSpeech` (hooks/) is the teacher's voice — one expo-audio player speaking arbitrary texts on the shared `playbackBus`, feeding `lib/avatar/lipSync.ts` viseme timelines (ElevenLabs character alignment when available, text-timing heuristic otherwise; `feed.getTimeSeconds()` reads `player.currentTime` synchronously for per-frame sync). Renderers: `TeacherAvatar3D` (native-only, `@react-three/fiber/native` **pinned 9.6.1** + expo-gl, GLB with Oculus-viseme/ARKit morph targets, all animation in `useFrame` with zero React state, `gl.pixelStorei` shim required) is lazy-loaded inside a **silent** error boundary that falls back to `TeacherAvatar2D` (procedural RN Animated, also the web renderer). The model lives at `assets/avatar/teacher.glb` (`metro.config.js` adds `glb` to assetExts; see `assets/avatar/README.md` for the required morph/mesh names and how to swap avatars).
- **`lib/offline/`** — offline-first plumbing wired at app startup (`app/_layout.tsx`): `network.ts` (wires TanStack's `onlineManager` to real device connectivity via `expo-network`), `persistQueryClient.ts` (file-backed `AsyncStoragePersister` + `registerMutationDefaults()`, which re-registers real `mutationFn`s so a mutation paused offline can resume after an app kill — its serialized record has no closure to call otherwise), and `persistStorage.ts` (the storage adapter, native-only — `expo-file-system`'s `File`/`Directory` classes call a native-only `validatePath()` in their **constructors**, so always build them lazily inside a function, never at module scope, or the web bundle crashes on import regardless of any downstream `Platform.OS` check).
- **`lib/languages/`** — `LanguagePack`s are **data only** (`packs/{en,es,fr}.ts` + `registry.ts`). **Adding a language = add a pack file + seed rows; no core-loop/UI/edge-function changes.** Users can switch their target language/accent **anytime** from the Profile screen (not locked to the onboarding choice); it saves via `updateProfile` + `queryClient.invalidateQueries()` so every screen re-reads the new language.
- **`supabase/`** — `migrations/0001_init.sql` (schema, RLS, storage bucket + policies, signup trigger, scoring RPCs, seed) and `0003_streak_calendar.sql` (adds `attempts.duration_seconds`; `streak_backfills` table, select-only RLS — all writes go through `backfill_streak_day()`; rewrites `touch_streak()` to require the day's practiced duration to meet `profiles.daily_goal_minutes` before advancing the streak, instead of firing on any attempt), `0007_xp.sql` (**XP ledger**: `xp_events` + `user_xp`, select-only RLS; `award_xp()` is SECURITY DEFINER with execute **revoked from clients** — only service_role/other definer functions may call it, since a client-callable version could mint XP with arbitrary ref_ids; unique `(user_id, reason, ref_id)` makes every award idempotent) and `0008_quizzes.sql` (quiz lesson category/exercise type + `complete_quiz()`, client-callable, derives the user from `auth.uid()`, XP deduped per quiz per UTC day), and `functions/{assess-pronunciation,tutor,ai-teacher,text-to-speech}` (Deno; `SPEECH_PROVIDER`/`LLM_PROVIDER`/`TTS_PROVIDER` switch between real Azure/Claude/ElevenLabs and a **mock** mode so the loop runs before keys exist; `text-to-speech` with `TTS_PROVIDER=elevenlabs` also caches a `{hash}.json` character alignment beside each mp3 in `tts-cache` — that's what drives avatar lip sync). Deploy + secrets: `supabase/functions/README.md`. Any `security definer` RPC that a client can call directly (like `backfill_streak_day`/`complete_quiz`) must derive the user id from `auth.uid()` internally — never trust a client-supplied user-id parameter.
- **`components/`** — reusable UI (`ScoreRing`, `MetricBar`, `PhonemeHeatmap`, `FeedbackCard`, `RecordButton`, `StreakCalendar` (month-grid streak/backfill calendar on Progress), `ui.tsx` primitives), plus `CenteredContent` (wrap screen content in it — caps to `CONTENT_MAX_WIDTH` = 560 and centers the column so nothing stretches edge-to-edge on web/tablet; the tab bar is capped the same way), `ProfileButton` (round avatar in the top-right of Home/Tutor/Progress headers → opens Profile), and `ErrorBoundary` (class component wrapping `RootNavigator` in `app/_layout.tsx` — the app's only crash safety net; catches uncaught render errors with a friendly "Try again" reset instead of a blank screen/redbox in production). **`types/`** — domain types mirroring the DB.
- **`app.json` / `eas.json`** — Expo config (bundle IDs, scheme `mobileapp`, plugins incl. mic permission) and the `development`/`preview`/`production` EAS profiles.

**Secrets never ship in the bundle**: the app holds only `EXPO_PUBLIC_SUPABASE_URL`/`ANON_KEY` (public, RLS-protected); Azure/Anthropic keys live only in Supabase Edge Function secrets. Uses the New Architecture and `expo-dev-client`; TypeScript `strict`. Edge functions (Deno) are excluded from the app `tsc` via `tsconfig` `exclude`.

**Known limitation:** expo-audio can't emit WAV on Android, so real Azure scoring works on iOS today; Android needs a transcode step (mock mode works on both). See the plan/README.

## Native code

`ios/` and `android/` are **gitignored** — this is a managed/CNG workflow. Do not commit native folders. Run `npm run prebuild` only when you genuinely need to inspect or eject to bare native code; otherwise let EAS Build generate them. Prefer config plugins in `app.json` over hand-editing native files.

## Mobile UX & performance
- Handle loading, empty, and error states explicitly; keep the UI responsive during async work (optimistic updates where sensible).
- Design for varied screen sizes and safe areas; wrap screen content in `CenteredContent` so it stays a readable centered column on wide (web/tablet) viewports instead of stretching to the edges.
- **Theme:** the logged-in app is **light** (`userInterfaceStyle` light; tokens in `lib/theme.ts`) — dark mode was tried and explicitly rejected, so don't reintroduce it without asking. The **auth screens are the exception**: they use a self-contained dark charcoal gradient built from **local color literals, not theme tokens**, so changing `lib/theme.ts` never affects sign-in/up — keep them self-contained.
- **Tab bar:** `app/(tabs)/_layout.tsx` + `components/GlassTabButton.tsx` render Home/Tutor/Progress as separate floating pill buttons (transparent `tabBarStyle`, explicit `height`/`paddingBottom` via `useSafeAreaInsets()` — don't just pad the pill itself, the bar needs the room too) with an `expo-blur` `BlurView` fading in behind the selected pill. The custom `tabBarButton` replicates `PlatformPressable`'s web `preventDefault()` logic to stop real browser navigation/reloads on `<a>`-rendered tab links — don't drop that when touching this file.
- Any screen reachable as a deep link or after a reload (e.g. `exercise/[exerciseId]`, `focus`, `profile`) may have no back-stack — guard `router.back()` with `router.canGoBack()` and fall back to `router.replace(...)` a known route, or the user gets stranded.
- Watch performance on low-end devices: avoid unnecessary re-renders, use `FlatList`/`FlashList` for long lists, optimize images and assets.
- User-facing errors should be friendly and actionable; log technical detail for diagnostics — never leak internals into the UI.

## Data & networking
Supabase is fully wired (Postgres + Auth + Storage + Edge Functions) — trust stays on the server via RLS, session tokens live in `expo-secure-store`, and all fetches go through the typed `lib/api/*` layer + TanStack Query (`lib/queryClient.ts`/`queryKeys.ts`), never ad-hoc calls in components.
- **Day-keying:** any logic that buckets rows by calendar day (streaks, the Progress calendar) must stay UTC-based end to end — Postgres functions pin `set timezone = 'UTC'` and use `current_date`/`created_at::date`; client code must bucket with UTC via `lib/date.ts`'s `utcDateKey`/`todayUTCKey` (or `Date.UTC(...)` for month-boundary math), never local `Date` methods, or client and server disagree near midnight/month boundaries.
- **XP is server-awarded only:** clients never write XP — awards happen in the assess-pronunciation edge function (service-role client), `touch_streak()` (daily bonus), and `complete_quiz()`; the client just reads `user_xp` (`lib/api/xp.ts`) and derives levels with the pure curve in `lib/xp.ts`. When adding a new XP source, award through `award_xp()` with a deterministic `ref_id` so retries can't double-award.
- **Cache lifetime:** `lib/queryClient.ts`'s `gcTime` must stay `>=` the offline persister's `maxAge` (`app/_layout.tsx`'s `PersistQueryClientProvider`, both currently `ONE_DAY_MS`) — if `gcTime` were shorter, an inactive query would get evicted from memory before it could ever be re-persisted, silently shrinking the offline window below what `maxAge` promises. Keep them equal (or `gcTime` longer) whenever either changes.

## Maintenance
Update this file when durable new patterns emerge (e.g., "Always use X for Y"). Keep it grounded in what this project actually is.

**Remember**: Ship reliable, secure software real users depend on. Less code > more code. Clarity > cleverness.
