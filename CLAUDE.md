# Home Contest

Prediction game for a song contest, played with friends: Expo (React Native, TypeScript) app, Supabase backend planned. Product decisions live in [docs/SPEC.md](docs/SPEC.md); read it before changing rules, scoring or screens.

Expo conventions and the "check versioned docs first" rule are in [AGENTS.md](AGENTS.md). The project is on Expo SDK 58.

## Commands

```bash
npm run web         # dev server in the browser (also: npm run android)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint (use this, `npx expo lint` rejects the installed eslint)
npm test            # jest, scoring rules
npm run test:db     # SQL migrations and security rules in an in-process Postgres
npx expo install <package>   # always use this to add dependencies
```

Run typecheck, lint and tests before calling a change done.

## Layout

- `src/app/` – Expo Router screens only. `(tabs)/` holds the four tabs; `predict/`, `player/`, `rooms/`, `admin/` are pushed on top. Auth and admin gating is in `src/app/_layout.tsx` via `Stack.Protected`.
- `src/domain/` – pure logic with no React or storage: types, scoring, countries, time formatting. Scoring changes need a test in `src/domain/__tests__/`.
- `src/data/` – the backend boundary. `state.ts` holds the shared `AppState`, selectors and the `Backend` interface; `supabase.ts` and `demo.ts` implement it; `store.ts` picks one (Supabase when `.env` has the project URL and key) and is the only module screens import. A new action goes into the interface and both backends.
- `src/components/` – shared UI. `ui.tsx` has the primitives (`Screen`, `Row`, `Button`, `Chip`, `TextField`).
- `supabase/` – migrations and their tests. `score_semi`/`score_final` in SQL mirror `src/domain/scoring.ts`; change both together and keep the shared test cases in step.
- `src/i18n/` – `lt.ts` is the source of truth for keys, `en.ts` must match its type.

## Rules that are easy to break

- One dark design, no light mode. Colours come only from `src/theme.ts`; each of the three accent colours has one job (see comments there).
- Every user-facing string goes through i18n in both Lithuanian and English.
- Players must never see unpublished results or other players' predictions before a show locks. `results` is published data, `drafts` is admin-only.
- The app name and assets must not use the word "Eurovision" or its branding (trademark).
- Never put the administrator's email in the repository; admin is an `is_admin` flag set in the database.
- Use `confirm()` from `src/components/confirm.ts` instead of `Alert.alert`, which does nothing on web.
- `android/` and `ios/` are generated; configure native behaviour in `app.json`.
