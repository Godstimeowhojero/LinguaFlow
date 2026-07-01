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

Minimal single-screen Expo app, currently the blank template:

- **`index.ts`** — entry point; calls `registerRootComponent(App)` (from `package.json` `"main"`). Replaces the usual RN `AppRegistry` boilerplate; works in both Expo Go and native builds.
- **`App.tsx`** — root component. All UI currently lives here.
- **`app.json`** — Expo config: bundle IDs (`com.godstimeowhojero.mobileapp`, both platforms), version/build numbers, adaptive icons, URL scheme (`mobileapp`), EAS `projectId`. Change bundle identifiers before publishing.
- **`eas.json`** — three EAS build profiles: `development` (dev client, internal), `preview` (internal; Android APK, iOS simulator), `production` (auto-increments version). `appVersionSource` is `local`, so versions come from `app.json`, not remote.

Uses the New Architecture (default in RN 0.76+) and `expo-dev-client` for custom native dev builds. TypeScript is `strict`, extending `expo/tsconfig.base`.

As the app grows, keep a conventional RN layout — screens/navigation, `components/` (reusable UI), `lib/` (clients, helpers), `hooks/`, `types/` — but don't introduce this structure until there's code that needs it.

## Native code

`ios/` and `android/` are **gitignored** — this is a managed/CNG workflow. Do not commit native folders. Run `npm run prebuild` only when you genuinely need to inspect or eject to bare native code; otherwise let EAS Build generate them. Prefer config plugins in `app.json` over hand-editing native files.

## Mobile UX & performance
- Handle loading, empty, and error states explicitly; keep the UI responsive during async work (optimistic updates where sensible).
- Design for varied screen sizes and safe areas; respect the configured light `userInterfaceStyle` (revisit if adding dark mode).
- Watch performance on low-end devices: avoid unnecessary re-renders, use `FlatList`/`FlashList` for long lists, optimize images and assets.
- User-facing errors should be friendly and actionable; log technical detail for diagnostics — never leak internals into the UI.

## Data & networking (when introduced)
No server, storage, or auth exists yet. When added: keep trust on the server, store session tokens in `expo-secure-store`, validate every response, and use a dedicated data-fetching layer (e.g., TanStack Query) rather than ad-hoc fetches in components.

## Maintenance
Update this file when durable new patterns emerge (e.g., "Always use X for Y"). Keep it grounded in what this project actually is.

**Remember**: Ship reliable, secure software real users depend on. Less code > more code. Clarity > cleverness.
