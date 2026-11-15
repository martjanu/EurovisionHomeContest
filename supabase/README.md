# Database

Postgres schema for Supabase. Everything a player must not be able to do is blocked here, not in the app.

- `migrations/` – schema, row-level security, scoring and the functions the app calls.
- `tests/db.test.mjs` – runs the migrations in an in-process Postgres ([PGlite](https://pglite.dev)) and checks the rules: hidden predictions before the lock, administrator-only publishing, scoring, rooms.

```bash
npm run test:db
```

The tests stub the `auth` schema and roles that Supabase provides, so they need no Supabase project or Docker.

## Applying to a project

Paste the migration files, in order, into the Supabase SQL editor and run them. Then make your own account the administrator (replace the email):

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com');
```

## Scoring lives in two places

`score_semi` and `score_final` mirror `src/domain/scoring.ts`. Both are tested against the same cases; change them together.
