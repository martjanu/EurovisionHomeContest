// Runs the migration against an in-process Postgres (PGlite) and checks the rules the database must enforce.
// The `auth` schema and roles below stand in for what Supabase provides.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';

import { PGlite } from '@electric-sql/pglite';

const SUPABASE_STUB = `
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}'
  );
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public, auth to anon, authenticated;
`;

const SF1 = ['SE', 'EE', 'LT', 'SM', 'CY', 'NO', 'BE'];
const SF2 = ['AM', 'AU', 'AZ', 'CZ', 'DK', 'FI', 'GE'];
const AUTO = ['DE', 'ES', 'FR', 'GB', 'IT', 'AT'];

let db;
let admin, ruta, jonas;

async function createUser(name) {
  const { rows } = await db.query(
    `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
    [`${name.toLowerCase()}@example.test`, { name }],
  );
  return rows[0].id;
}

/** Runs queries the way a signed-in client would: as the `authenticated` role with that user's id. */
async function as(userId, run) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId]);
  await db.exec('set role authenticated');
  try {
    return await run();
  } finally {
    await db.exec('reset role');
  }
}

const rpc = (userId, sql, params = []) => as(userId, () => db.query(sql, params));

before(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const dir = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(file, dir), 'utf8'));

  admin = await createUser('Admin');
  ruta = await createUser('Ruta');
  jonas = await createUser('Jonas');
  await db.query(`update public.profiles set is_admin = true where id = $1`, [admin]);

  // Smaller semi-finals keep the fixtures readable: 7 countries, 2 eliminated.
  await db.exec(`update public.shows set eliminated_count = 2 where kind = 'semi'`);
  for (const [show, countries] of [['sf1', SF1], ['sf2', SF2]]) {
    for (const country of countries) {
      await rpc(admin, `insert into public.entries (show_id, country) values ($1, $2)`, [show, country]);
    }
  }
  for (const country of AUTO) {
    await rpc(
      admin,
      `insert into public.entries (show_id, country, auto_qualifier) values ('final', $1, true)`,
      [country],
    );
  }
});

describe('profiles', () => {
  it('creates a profile from the sign-up name', async () => {
    const { rows } = await db.query(`select name, is_admin from public.profiles where id = $1`, [ruta]);
    assert.deepEqual(rows[0], { name: 'Ruta', is_admin: false });
  });

  it('lets a player rename themselves but not become an administrator', async () => {
    await rpc(ruta, `update public.profiles set name = 'Rūta' where id = $1`, [ruta]);
    await assert.rejects(
      rpc(ruta, `update public.profiles set is_admin = true where id = $1`, [ruta]),
      /permission denied/,
    );
  });

  it('does not let a player rename somebody else', async () => {
    await rpc(ruta, `update public.profiles set name = 'Hacked' where id = $1`, [jonas]);
    const { rows } = await db.query(`select name from public.profiles where id = $1`, [jonas]);
    assert.equal(rows[0].name, 'Jonas');
  });
});

describe('scoring functions match src/domain/scoring.ts', () => {
  const ranking = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];
  const final = async (top10, bottom3) =>
    (await db.query(`select public.score_final($1, $2, $3) as points`, [top10, bottom3, ranking])).rows[0]
      .points;
  const semi = async (picks, actual) =>
    (await db.query(`select * from public.score_semi($1, $2)`, [picks, actual])).rows[0];

  it('scores semi-finals with the golden point', async () => {
    assert.deepEqual(await semi(['A', 'B', 'X'], ['A', 'B', 'C']), { points: 2, golden: false });
    assert.deepEqual(await semi(['C', 'A', 'B'], ['A', 'B', 'C']), { points: 4, golden: true });
    assert.deepEqual(await semi(['X', 'Y', 'Z'], ['A', 'B', 'C']), { points: 0, golden: false });
    assert.equal((await semi(['A', 'A', 'A'], ['A', 'B', 'C'])).points, 1);
  });

  it('scores the bottom 3 regardless of order', async () => {
    assert.equal(await final([], ['N', 'L', 'A']), 2);
  });

  it('gives 2 for an exact place and 1 for off by one', async () => {
    assert.equal(await final(['A', 'C', 'B', 'F'], []), 4);
  });

  it('counts off by one across the top 10 boundary', async () => {
    assert.equal(await final(['X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'X8', 'X9', 'K'], []), 1);
  });

  it('reaches 23 for a perfect prediction', async () => {
    assert.equal(await final(ranking.slice(0, 10), ['L', 'M', 'N']), 23);
  });
});

describe('predictions', () => {
  it('rejects a wrong number of picks and unknown countries', async () => {
    const save = (picks) => rpc(ruta, `select public.save_semi_prediction('sf1', $1)`, [picks]);
    await assert.rejects(save(['SM']), /pick exactly 2/);
    await assert.rejects(save(['SM', 'SM']), /pick exactly 2/);
    await assert.rejects(save(['SM', 'AM']), /not in this show/);
  });

  it('cannot be written around the save function', async () => {
    await assert.rejects(
      rpc(ruta, `insert into public.predictions (user_id, show_id, eliminated) values ($1, 'sf1', '{SM,CY}')`, [ruta]),
      /permission denied/,
    );
  });

  it('hides other players until the show locks', async () => {
    await rpc(ruta, `select public.save_semi_prediction('sf1', $1)`, [['SM', 'CY']]);
    await rpc(jonas, `select public.save_semi_prediction('sf1', $1)`, [['SM', 'BE']]);

    const visible = async () =>
      (await rpc(jonas, `select user_id from public.predictions where show_id = 'sf1'`)).rows.length;
    assert.equal(await visible(), 1);

    await rpc(admin, `select public.set_lock_time('sf1', now() - interval '1 minute')`);
    assert.equal(await visible(), 2);
  });

  it('rejects changes after the lock', async () => {
    await assert.rejects(
      rpc(ruta, `select public.save_semi_prediction('sf1', $1)`, [['SE', 'EE']]),
      /locked/,
    );
  });

  it('keeps the final closed until both semi-finals are published', async () => {
    await assert.rejects(
      rpc(ruta, `select public.save_final_prediction($1, $2)`, [AUTO, AUTO.slice(0, 3)]),
      /not open yet/,
    );
  });
});

describe('administration', () => {
  it('is closed to players', async () => {
    await assert.rejects(rpc(ruta, `select public.publish_results('sf1')`), /administrator only/);
    await assert.rejects(
      rpc(ruta, `select public.save_draft_result('sf1', '{SM,CY}', null)`),
      /administrator only/,
    );
    await assert.rejects(rpc(ruta, `select public.set_lock_time('sf1', now())`), /administrator only/);
    await assert.rejects(
      rpc(ruta, `insert into public.entries (show_id, country) values ('sf1', 'XX')`),
      /row-level security/,
    );
  });

  it('keeps drafts hidden from players', async () => {
    await rpc(admin, `select public.save_draft_result('sf1', '{SM,CY}', null)`);
    assert.equal((await rpc(ruta, `select * from public.draft_results`)).rows.length, 0);
    assert.equal((await rpc(ruta, `select * from public.results`)).rows.length, 0);
    assert.equal((await rpc(admin, `select * from public.draft_results`)).rows.length, 1);
  });

  it('refuses to publish an incomplete draft', async () => {
    await rpc(admin, `select public.save_draft_result('sf2', '{AM}', null)`);
    await assert.rejects(rpc(admin, `select public.publish_results('sf2')`), /mark exactly 2/);
  });

  it('publishes a semi-final and scores everyone', async () => {
    await rpc(admin, `select public.publish_results('sf1')`);
    const { rows } = await rpc(
      jonas,
      `select p.name, s.points, s.golden from public.scores s join public.profiles p on p.id = s.user_id
       where s.show_id = 'sf1' order by s.points desc`,
    );
    assert.deepEqual(rows, [
      { name: 'Rūta', points: 3, golden: true },
      { name: 'Jonas', points: 1, golden: false },
    ]);
  });

  it('rescores when a corrected result is published again', async () => {
    await rpc(admin, `select public.save_draft_result('sf1', '{SM,BE}', null)`);
    await rpc(admin, `select public.publish_results('sf1')`);
    const { rows } = await db.query(
      `select p.name, s.points from public.scores s join public.profiles p on p.id = s.user_id
       where s.show_id = 'sf1' order by s.points desc`,
    );
    assert.deepEqual(rows, [
      { name: 'Jonas', points: 3 },
      { name: 'Rūta', points: 1 },
    ]);
  });

  it('builds the list of finalists from both semi-finals', async () => {
    await rpc(admin, `select public.save_draft_result('sf2', '{AM,AU}', null)`);
    await rpc(admin, `select public.publish_results('sf2')`);
    const { rows } = await db.query(
      `select country from public.entries where show_id = 'final' order by country`,
    );
    const expected = [
      ...AUTO,
      ...SF1.filter((c) => !['SM', 'BE'].includes(c)),
      ...SF2.filter((c) => !['AM', 'AU'].includes(c)),
    ].sort();
    assert.deepEqual(rows.map((row) => row.country), expected);
  });

  it('scores the final from the published ranking', async () => {
    const finalists = (
      await db.query(`select country from public.entries where show_id = 'final' order by country`)
    ).rows.map((row) => row.country);
    const top10 = finalists.slice(0, 10);
    const bottom3 = finalists.slice(-3);

    await rpc(ruta, `select public.save_final_prediction($1, $2)`, [top10, bottom3]);
    await assert.rejects(
      rpc(jonas, `select public.save_final_prediction($1, $2)`, [top10, top10.slice(0, 3)]),
      /different countries/,
    );

    await rpc(admin, `select public.save_draft_result('final', null, $1)`, [finalists.slice(0, 5)]);
    await assert.rejects(rpc(admin, `select public.publish_results('final')`), /rank all 16/);

    await rpc(admin, `select public.save_draft_result('final', null, $1)`, [finalists]);
    await rpc(admin, `select public.publish_results('final')`);
    const { rows } = await db.query(
      `select points from public.scores where show_id = 'final' and user_id = $1`,
      [ruta],
    );
    assert.equal(rows[0].points, 23);
  });
});

describe('rooms', () => {
  let room;

  it('creates a private room with the host as its first member', async () => {
    room = (await rpc(ruta, `select * from public.create_room('Draugai', false)`)).rows[0];
    assert.match(room.code, /^[A-Z2-9]{6}$/);
    const { rows } = await rpc(ruta, `select user_id from public.room_members where room_id = $1`, [room.id]);
    assert.deepEqual(rows, [{ user_id: ruta }]);
  });

  it('hides a private room from non-members', async () => {
    assert.equal((await rpc(jonas, `select id from public.rooms`)).rows.length, 0);
    await assert.rejects(rpc(jonas, `select public.join_public_room($1)`, [room.id]), /not public/);
  });

  it('lets a player join with the invite code', async () => {
    const joined = (await rpc(jonas, `select * from public.join_room_by_code($1)`, [room.code.toLowerCase()]))
      .rows[0];
    assert.equal(joined.id, room.id);
    assert.equal((await rpc(jonas, `select id from public.rooms`)).rows.length, 1);
    assert.equal((await rpc(jonas, `select * from public.join_room_by_code('NOPE')`)).rows[0].id, null);
  });

  it('lets only the host remove others, and keeps the host in the room', async () => {
    const remove = (actor, target) =>
      rpc(actor, `delete from public.room_members where room_id = $1 and user_id = $2`, [room.id, target]);
    const members = async () =>
      (await db.query(`select count(*)::int as n from public.room_members where room_id = $1`, [room.id]))
        .rows[0].n;

    await remove(jonas, ruta);
    await remove(ruta, ruta);
    assert.equal(await members(), 2);

    await remove(ruta, jonas);
    assert.equal(await members(), 1);
  });

  it('lets only the host delete the room', async () => {
    await rpc(jonas, `select * from public.join_room_by_code($1)`, [room.code]);
    await rpc(jonas, `delete from public.rooms where id = $1`, [room.id]);
    assert.equal((await db.query(`select 1 from public.rooms`)).rows.length, 1);
    await rpc(ruta, `delete from public.rooms where id = $1`, [room.id]);
    assert.equal((await db.query(`select 1 from public.rooms`)).rows.length, 0);
  });
});

describe('accounts', () => {
  it('deletes the account together with its data', async () => {
    await rpc(jonas, `select public.delete_my_account()`);
    assert.equal((await db.query(`select 1 from public.profiles where id = $1`, [jonas])).rows.length, 0);
    assert.equal((await db.query(`select 1 from public.predictions where user_id = $1`, [jonas])).rows.length, 0);
  });
});
