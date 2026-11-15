-- Home Contest: schema, row-level security and game logic.
--
-- Rules enforced here rather than in the app:
--   * predictions can only be written through save_* functions, which check the lock time;
--   * nobody can read another player's prediction before the show locks;
--   * only an administrator can edit drafts, lock times and publish results;
--   * scores are computed in the database when results are published.

-- ---------------------------------------------------------------------------
-- Tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  language text check (language in ('lt', 'en')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.shows (
  id text primary key check (id in ('sf1', 'sf2', 'final')),
  kind text not null check (kind in ('semi', 'final')),
  -- null means the lock time is not scheduled yet, so the show is open
  locks_at timestamptz,
  -- how many countries are eliminated in a semi-final; null for the final
  eliminated_count int check (eliminated_count > 0),
  results_published boolean not null default false,
  check ((kind = 'semi') = (eliminated_count is not null))
);

create table public.entries (
  show_id text not null references public.shows (id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  -- final only: countries that skip the semi-finals
  auto_qualifier boolean not null default false,
  primary key (show_id, country)
);

-- What the administrator is editing. Players never see this table.
create table public.draft_results (
  show_id text primary key references public.shows (id) on delete cascade,
  eliminated text[],
  ranking text[]
);

-- Published results, copied from the draft by publish_results().
create table public.results (
  show_id text primary key references public.shows (id) on delete cascade,
  eliminated text[],
  ranking text[],
  published_at timestamptz not null default now()
);

create table public.predictions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  show_id text not null references public.shows (id) on delete cascade,
  eliminated text[],
  top10 text[],
  bottom3 text[],
  updated_at timestamptz not null default now(),
  primary key (user_id, show_id)
);

create table public.scores (
  user_id uuid not null references public.profiles (id) on delete cascade,
  show_id text not null references public.shows (id) on delete cascade,
  points int not null,
  golden boolean not null default false,
  primary key (user_id, show_id)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 32),
  is_public boolean not null default false,
  code text not null unique,
  host_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index room_members_user_idx on public.room_members (user_id);

insert into public.shows (id, kind, eliminated_count) values
  ('sf1', 'semi', 5),
  ('sf2', 'semi', 5),
  ('final', 'final', null);

-- ---------------------------------------------------------------------------
-- Helpers

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

create function public.is_locked(show text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select s.locks_at <= now() from public.shows s where s.id = show), false);
$$;

-- Security definer so room policies can check membership without recursing into themselves.
create function public.is_room_member(room uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.room_members m where m.room_id = room and m.user_id = auth.uid()
  );
$$;

create function public.is_room_public(room uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select r.is_public from public.rooms r where r.id = room), false);
$$;

create function public.is_room_host(room uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.rooms r where r.id = room and r.host_id = auth.uid());
$$;

create function public.has_duplicates(items text[]) returns boolean
language sql immutable set search_path = ''
as $$
  select count(*) <> count(distinct item) from unnest(items) as item;
$$;

-- ---------------------------------------------------------------------------
-- Scoring. Mirrors src/domain/scoring.ts; keep the two in step.

-- 1 point per guessed eliminated country, plus 1 golden point for guessing all of them.
create function public.score_semi(predicted text[], actual text[], out points int, out golden boolean)
language sql immutable set search_path = ''
as $$
  with hits as (
    select count(distinct p) as n from unnest(predicted) as p where p = any (actual)
  )
  select
    (n + case when cardinality(actual) > 0 and n = cardinality(actual) then 1 else 0 end)::int,
    cardinality(actual) > 0 and n = cardinality(actual)
  from hits;
$$;

-- Bottom 3: 1 point per country, order ignored. Top 10: 2 for an exact place, 1 when off by one.
create function public.score_final(top10 text[], bottom3 text[], ranking text[]) returns int
language sql immutable set search_path = ''
as $$
  select (
    (
      select count(distinct b)
      from unnest(bottom3) as b
      where b = any (ranking[greatest(cardinality(ranking) - 2, 1):])
    )
    +
    (
      select coalesce(sum(case abs(array_position(ranking, t.country) - t.place)
                            when 0 then 2 when 1 then 1 else 0 end), 0)
      from unnest(top10[1:10]) with ordinality as t (country, place)
      where array_position(ranking, t.country) is not null
    )
  )::int;
$$;

-- ---------------------------------------------------------------------------
-- Profiles are created together with the auth user.

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      'Player'
    ), 24)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Player actions

create function public.save_semi_prediction(show text, picks text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  needed int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select s.eliminated_count into needed from public.shows s where s.id = show and s.kind = 'semi';
  if needed is null then raise exception 'unknown semi-final %', show; end if;
  if public.is_locked(show) then raise exception 'predictions are locked'; end if;
  if cardinality(picks) is distinct from needed or public.has_duplicates(picks) then
    raise exception 'pick exactly % different countries', needed;
  end if;
  if exists (
    select 1 from unnest(picks) as p
    where not exists (select 1 from public.entries e where e.show_id = show and e.country = p)
  ) then
    raise exception 'country is not in this show';
  end if;

  insert into public.predictions (user_id, show_id, eliminated)
  values (auth.uid(), show, picks)
  on conflict (user_id, show_id) do update set eliminated = excluded.eliminated, updated_at = now();
end;
$$;

create function public.save_final_prediction(top text[], bottom text[]) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if public.is_locked('final') then raise exception 'predictions are locked'; end if;
  -- The finalists are complete only after both semi-finals are published.
  if exists (select 1 from public.shows s where s.kind = 'semi' and not s.results_published) then
    raise exception 'the final is not open yet';
  end if;
  if cardinality(top) is distinct from 10 or cardinality(bottom) is distinct from 3
     or public.has_duplicates(top || bottom) then
    raise exception 'pick 10 and 3 different countries';
  end if;
  if exists (
    select 1 from unnest(top || bottom) as p
    where not exists (select 1 from public.entries e where e.show_id = 'final' and e.country = p)
  ) then
    raise exception 'country is not in the final';
  end if;

  insert into public.predictions (user_id, show_id, top10, bottom3)
  values (auth.uid(), 'final', top, bottom)
  on conflict (user_id, show_id) do update
    set top10 = excluded.top10, bottom3 = excluded.bottom3, updated_at = now();
end;
$$;

create function public.create_room(room_name text, public_room boolean) returns public.rooms
language plpgsql security definer set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
  room public.rooms;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  loop
    select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      into new_code from generate_series(1, 6);
    exit when not exists (select 1 from public.rooms r where r.code = new_code);
  end loop;

  insert into public.rooms (name, is_public, code, host_id)
  values (trim(room_name), public_room, new_code, auth.uid())
  returning * into room;
  insert into public.room_members (room_id, user_id) values (room.id, auth.uid());
  return room;
end;
$$;

-- Private rooms are invisible to non-members, so joining by code has to go through a function.
create function public.join_room_by_code(invite_code text) returns public.rooms
language plpgsql security definer set search_path = ''
as $$
declare
  room public.rooms;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into room from public.rooms r where r.code = upper(trim(invite_code));
  if not found then return null; end if;
  insert into public.room_members (room_id, user_id) values (room.id, auth.uid())
  on conflict do nothing;
  return room;
end;
$$;

create function public.join_public_room(room uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.is_room_public(room) then raise exception 'room is not public'; end if;
  insert into public.room_members (room_id, user_id) values (room, auth.uid())
  on conflict do nothing;
end;
$$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- Administrator actions

create function public.set_lock_time(show text, new_time timestamptz) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'administrator only'; end if;
  update public.shows set locks_at = new_time where id = show;
end;
$$;

create function public.save_draft_result(show text, new_eliminated text[], new_ranking text[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'administrator only'; end if;
  insert into public.draft_results (show_id, eliminated, ranking)
  values (show, new_eliminated, new_ranking)
  on conflict (show_id) do update
    set eliminated = excluded.eliminated, ranking = excluded.ranking;
end;
$$;

-- Copies the draft into results, rebuilds the list of finalists and recomputes scores.
-- Safe to run again after correcting a mistake.
create function public.publish_results(show text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  target public.shows;
  draft public.draft_results;
  entry_count int;
begin
  if not public.is_admin() then raise exception 'administrator only'; end if;
  select * into target from public.shows s where s.id = show;
  select * into draft from public.draft_results d where d.show_id = show;
  if target.id is null or draft.show_id is null then raise exception 'nothing to publish'; end if;
  select count(*) into entry_count from public.entries e where e.show_id = show;

  if target.kind = 'semi' then
    if cardinality(draft.eliminated) is distinct from target.eliminated_count
       or public.has_duplicates(draft.eliminated)
       or exists (
         select 1 from unnest(draft.eliminated) as c
         where not exists (select 1 from public.entries e where e.show_id = show and e.country = c)
       ) then
      raise exception 'mark exactly % countries of this show', target.eliminated_count;
    end if;
  else
    if exists (select 1 from public.shows s where s.kind = 'semi' and not s.results_published) then
      raise exception 'publish both semi-finals first';
    end if;
    if entry_count = 0 or cardinality(draft.ranking) is distinct from entry_count
       or public.has_duplicates(draft.ranking)
       or exists (
         select 1 from unnest(draft.ranking) as c
         where not exists (select 1 from public.entries e where e.show_id = 'final' and e.country = c)
       ) then
      raise exception 'rank all % finalists', entry_count;
    end if;
  end if;

  insert into public.results (show_id, eliminated, ranking)
  values (show, draft.eliminated, draft.ranking)
  on conflict (show_id) do update
    set eliminated = excluded.eliminated, ranking = excluded.ranking, published_at = now();
  update public.shows set results_published = true where id = show;

  if target.kind = 'semi' then
    -- Finalists are the auto-qualifiers plus everyone who survived a published semi-final.
    delete from public.entries where show_id = 'final' and not auto_qualifier;
    insert into public.entries (show_id, country)
    select 'final', e.country
    from public.entries e
    join public.results r on r.show_id = e.show_id
    join public.shows s on s.id = e.show_id and s.kind = 'semi'
    where not e.country = any (r.eliminated)
    on conflict do nothing;
  end if;

  delete from public.scores where show_id = show;
  if target.kind = 'semi' then
    insert into public.scores (user_id, show_id, points, golden)
    select p.user_id, show, sc.points, sc.golden
    from public.predictions p
    cross join lateral public.score_semi(p.eliminated, draft.eliminated) as sc
    where p.show_id = show;
  else
    insert into public.scores (user_id, show_id, points, golden)
    select p.user_id, show, public.score_final(p.top10, p.bottom3, draft.ranking), false
    from public.predictions p
    where p.show_id = show;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security

alter table public.profiles enable row level security;
alter table public.shows enable row level security;
alter table public.entries enable row level security;
alter table public.draft_results enable row level security;
alter table public.results enable row level security;
alter table public.predictions enable row level security;
alter table public.scores enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;

-- Start from nothing and grant only what the policies below are meant to cover.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

grant select on public.profiles, public.shows, public.entries, public.results, public.predictions,
  public.scores, public.rooms, public.room_members, public.draft_results to authenticated;
-- Column grant: a player can rename themselves but can never set is_admin.
grant update (name, language) on public.profiles to authenticated;
grant insert, delete on public.entries to authenticated;
grant update (eliminated_count) on public.shows to authenticated;
grant delete on public.rooms, public.room_members to authenticated;

create policy "names are visible to signed-in players" on public.profiles
  for select to authenticated using (true);
create policy "players edit their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "shows are visible" on public.shows for select to authenticated using (true);
create policy "administrator edits shows" on public.shows
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "entries are visible" on public.entries for select to authenticated using (true);
create policy "administrator adds entries" on public.entries
  for insert to authenticated with check (public.is_admin());
create policy "administrator removes entries" on public.entries
  for delete to authenticated using (public.is_admin());

create policy "drafts are for the administrator" on public.draft_results
  for select to authenticated using (public.is_admin());

create policy "published results are visible" on public.results
  for select to authenticated using (true);

create policy "own predictions, and everyone's once the show is locked" on public.predictions
  for select to authenticated using (user_id = auth.uid() or public.is_locked(show_id));

create policy "scores are visible" on public.scores for select to authenticated using (true);

create policy "members and public rooms are visible" on public.rooms
  for select to authenticated using (is_public or public.is_room_member(id));
create policy "host deletes the room" on public.rooms
  for delete to authenticated using (host_id = auth.uid());

create policy "members see each other, public rooms show members" on public.room_members
  for select to authenticated
  using (public.is_room_member(room_id) or public.is_room_public(room_id));
-- A member can leave and the host can remove others, but the host cannot leave their own room.
create policy "leave or be removed by the host" on public.room_members
  for delete to authenticated
  using (
    (user_id = auth.uid() and not public.is_room_host(room_id))
    or (user_id <> auth.uid() and public.is_room_host(room_id))
  );

-- ---------------------------------------------------------------------------
-- Realtime: clients refresh when results, scores or room membership change.

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime
      add table public.shows, public.entries, public.results, public.scores, public.room_members;
  end if;
end;
$$;
