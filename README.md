# Home Contest

A mobile prediction game for watching a song contest with friends. Everyone guesses which countries drop out in the semi-finals and how the final ends, then the app scores the guesses and ranks the room.

Built with Expo (React Native) and TypeScript for Android and iOS from one codebase.

<p>
  <img src="docs/screenshots/home.jpg" alt="Home screen with the next show and rooms" width="240" />
  <img src="docs/screenshots/leaderboard.jpg" alt="Global leaderboard" width="240" />
  <img src="docs/screenshots/room.jpg" alt="Room screen with members and invite code" width="240" />
</p>

> **Status:** the app works end to end against Supabase with Google sign-in and guest accounts. Apple and email sign-in and the store release are next, see [Roadmap](#roadmap). Without a Supabase project it falls back to a local demo with sample opponents.

## How the game works

| Stage | You predict | Points |
|---|---|---|
| Semi-final 1 and 2 | The countries that will not reach the final | 1 per correct country, plus 1 golden point for getting all of them |
| Final, bottom 3 | Three countries that finish last, in any order | 1 per correct country |
| Final, top 10 | Exact places 1 to 10 | 2 for an exact place, 1 when off by one |

Predictions lock when voting closes, and other players' picks stay hidden until then. Points from all three shows add up, and equal totals share a place.

## Features

- **Rooms.** Create a private room with an invite code or a public one anyone can join. The host can remove members.
- **Leaderboards.** One per room, plus a global one across all players.
- **Predictions.** Tap-to-pick for semi-finals, an ordered top 10 and a bottom 3 for the final.
- **Administration.** One account manages the line-up, enters the official results as a draft and publishes them to everyone at once; scores and leaderboards update from that single source.
- **Two languages.** Lithuanian and English, following the device language with a manual switch.
- **One dark design.** A three-colour palette where each colour has a single job, compact rows, and touch targets of at least 48 pt.

## Tech stack

- [Expo SDK 58](https://docs.expo.dev) with Expo Router (file-based navigation, protected routes)
- React Native 0.88, React 19, TypeScript in strict mode
- i18next for translations
- Jest for the scoring rules, and database tests that run the SQL migrations in an in-process Postgres (PGlite)
- ESLint and GitHub Actions for checks on every push
- Supabase (Postgres, Auth, Realtime) for the backend, with scores computed in the database

## Project structure

```
src/
  app/          Screens (Expo Router). Tabs, prediction, rooms, administration.
  components/   Shared UI primitives and game components.
  data/         Backend boundary: one interface, a Supabase implementation and a local demo one.
  domain/       Pure game logic: types, scoring, countries, time. No React, no storage.
  i18n/         Lithuanian and English strings.
  theme.ts      Colours, spacing and type sizes.
supabase/       Database schema, row-level security and its tests.
docs/SPEC.md    Product decisions and rules (in Lithuanian).
```

Two choices shape the code:

- **Scoring is pure and tested.** Everything that decides points lives in `src/domain/scoring.ts` with unit tests, so the same rules can be mirrored in the database later and checked against the same cases.
- **The database enforces the rules.** Predictions are written only through functions that check the lock time, other players' picks are unreadable until a show locks, and only the administrator can publish results. The tests in `supabase/tests` prove each of these.
- **Screens never talk to storage directly.** They call async functions in `src/data/`, which has one `Backend` interface with two implementations. Connecting Supabase did not change a single screen's data access.

## Getting started

Requires Node.js 22.13 or newer.

```bash
npm install
```

```bash
npm run web
```

To run it on a phone, use `npm start` and scan the QR code with Expo Go.

With no configuration the app starts in demo mode; to try the administrator flow there, open **Profile** and turn on **Demo: administrator rights**.

To use a real backend, create a Supabase project, apply the migration as described in [supabase/README.md](supabase/README.md), turn on anonymous sign-ins and the Google provider, and copy `.env.example` to `.env` with the project URL and publishable key.

## Checks

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run test:db
```

## Roadmap

- [x] Database: schema, row-level security, scoring in SQL, with tests
- [x] App connected to Supabase, with realtime updates and guest accounts
- [x] Sign-in with Google (web flow verified; the native flow still needs a device test)
- [ ] Sign-in with Apple and email
- [ ] Push notification when results are published
- [ ] Country flags as images (emoji flags do not render on every platform)
- [ ] Google Play release, then App Store

## Note on naming

This is an independent fan project. It is not affiliated with or endorsed by any contest organiser or broadcaster.
