-- Phase 3: isolated, server-managed guest watchlists.
-- Do not enable Supabase anonymous Auth in the shared Wenodh-Academy project:
-- its auth.users trigger also writes to the Academy user_profiles table.
-- Guest tokens are random, HttpOnly-cookie credentials; only trusted server
-- routes use the service-role key. No client role receives access to guest rows.

create table if not exists public.mth_guest_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create index if not exists mth_guest_sessions_expiry_idx
  on public.mth_guest_sessions (expires_at)
  where revoked_at is null;

create table if not exists public.mth_guest_session_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[0-9a-f]{64}

alter table public.mth_guest_sessions enable row level security;
alter table public.mth_guest_session_rate_limits enable row level security;

revoke all privileges on table public.mth_guest_sessions from public, anon, authenticated;
revoke all privileges on table public.mth_guest_session_rate_limits from public, anon, authenticated;
grant all privileges on table public.mth_guest_sessions to service_role;
grant all privileges on table public.mth_guest_session_rate_limits to service_role;

-- Guest alerts are owned by a server-issued guest session rather than auth.users.
alter table public.mth_user_alerts
  alter column user_id drop not null;

alter table public.mth_user_alerts
  add column if not exists guest_session_id uuid
    references public.mth_guest_sessions(id) on delete cascade;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'mth_user_alerts_exactly_one_owner_check'
      and conrelid = 'public.mth_user_alerts'::regclass
  ) then
    alter table public.mth_user_alerts
      add constraint mth_user_alerts_exactly_one_owner_check
      check (num_nonnulls(user_id, guest_session_id) = 1);
  end if;
end;
$$;

alter table public.mth_user_alerts
  add column if not exists dedupe_key text;

update public.mth_user_alerts a
set dedupe_key = md5(concat_ws(
  '|',
  coalesce(a.user_id::text, ''),
  coalesce(a.guest_session_id::text, ''),
  lower(regexp_replace(btrim(a.movie_title), '\s+', ' ', 'g')),
  coalesce(a.city_id::text, ''),
  a.alert_scope,
  a.date_mode,
  coalesce(a.custom_date::text, ''),
  a.time_preference,
  coalesce((
    select string_agg(at.theatre_id::text, ',' order by at.theatre_id)
    from public.mth_alert_theatres at
    where at.alert_id = a.id
  ), '')
))
where a.dedupe_key is null;

alter table public.mth_user_alerts
  alter column dedupe_key set not null;

create unique index if not exists mth_user_alerts_user_dedupe_uidx
  on public.mth_user_alerts (user_id, dedupe_key)
  where user_id is not null;

create unique index if not exists mth_user_alerts_guest_dedupe_uidx
  on public.mth_user_alerts (guest_session_id, dedupe_key)
  where guest_session_id is not null;

create index if not exists mth_user_alerts_guest_status_idx
  on public.mth_user_alerts (guest_session_id, status, created_at desc)
  where guest_session_id is not null;

-- Guest-owned alert rows are accessible only through trusted server routes.
-- Keep direct client access revoked even though owner-scoped Auth policies exist.
revoke all privileges on table public.mth_user_alerts from public, anon, authenticated;
revoke all privileges on table public.mth_alert_theatres from public, anon, authenticated;
grant all privileges on table public.mth_user_alerts to service_role;
grant all privileges on table public.mth_alert_theatres to service_role;

create or replace function public.mth_create_guest_session(
  p_token_hash text,
  p_ip_hash text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_attempt_count integer;
  v_session_id uuid;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64} (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set
    request_count = case
      when limits.window_started_at < now() - interval '1 hour' then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at < now() - interval '1 hour' then now()
      else limits.window_started_at
    end
  returning request_count into v_attempt_count;

  if v_attempt_count > 10 then
    raise exception 'GUEST_SESSION_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.mth_guest_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '30 days')
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.mth_create_guest_alert(
  p_guest_session_id uuid,
  p_movie_title text,
  p_city_id uuid,
  p_alert_scope text,
  p_theatre_ids uuid[],
  p_date_mode text,
  p_custom_date date,
  p_time_preference text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_theatre_ids uuid[] := '{}'::uuid[];
  v_theatre_count integer := 0;
  v_dedupe_key text;
  v_alert_id uuid;
begin
  perform 1
  from public.mth_guest_sessions
  where id = p_guest_session_id
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Guest session is invalid or expired.' using errcode = '28000';
  end if;

  if p_movie_title is null or length(btrim(p_movie_title)) < 2 or length(btrim(p_movie_title)) > 120 then
    raise exception 'Movie title must contain 2 to 120 characters.' using errcode = '22023';
  end if;

  if p_city_id is null or not exists (
    select 1 from public.mth_cities
    where id = p_city_id and is_enabled = true
  ) then
    raise exception 'Selected city is unavailable.' using errcode = '22023';
  end if;

  if p_alert_scope is null or p_alert_scope not in ('city_wide', 'cinema_specific') then
    raise exception 'Invalid alert scope.' using errcode = '22023';
  end if;

  if p_date_mode is null or p_date_mode not in ('premiere', 'opening_day', 'weekend', 'custom', 'any') then
    raise exception 'Invalid date preference.' using errcode = '22023';
  end if;

  if (p_date_mode = 'custom' and (p_custom_date is null or p_custom_date < current_date))
     or (p_date_mode <> 'custom' and p_custom_date is not null) then
    raise exception 'Invalid custom date.' using errcode = '22023';
  end if;

  if p_time_preference is null or p_time_preference not in ('any', 'morning', 'afternoon', 'evening', 'night') then
    raise exception 'Invalid time preference.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct requested.id order by requested.id), '{}'::uuid[])
    into v_theatre_ids
  from unnest(coalesce(p_theatre_ids, '{}'::uuid[])) as requested(id);

  v_theatre_count := coalesce(cardinality(v_theatre_ids), 0);

  if v_theatre_count > 20 then
    raise exception 'A cinema-specific alert can target at most 20 cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'city_wide' and v_theatre_count <> 0 then
    raise exception 'City-wide alerts cannot include individual cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'cinema_specific' and v_theatre_count = 0 then
    raise exception 'Choose at least one cinema for a cinema-specific alert.' using errcode = '22023';
  end if;

  if v_theatre_count > 0 and exists (
    select 1
    from unnest(v_theatre_ids) as requested(id)
    left join public.mth_theatres t
      on t.id = requested.id
     and t.city_id = p_city_id
     and t.is_enabled = true
    where t.id is null
  ) then
    raise exception 'One or more selected cinemas are unavailable in this city.' using errcode = '22023';
  end if;

  v_dedupe_key := md5(concat_ws(
    '|',
    p_guest_session_id::text,
    lower(regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g')),
    p_city_id::text,
    p_alert_scope,
    p_date_mode,
    coalesce(p_custom_date::text, ''),
    p_time_preference,
    array_to_string(v_theatre_ids, ',')
  ));

  if not exists (
    select 1 from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and dedupe_key = v_dedupe_key
  ) and (
    select count(*) from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and status in ('active', 'paused')
  ) >= 100 then
    raise exception 'A guest watchlist can contain at most 100 active or paused alerts.' using errcode = '22023';
  end if;

  insert into public.mth_user_alerts (
    user_id, guest_session_id, movie_title, city_id, alert_scope, dedupe_key,
    date_mode, custom_date, time_preference, status
  )
  values (
    null, p_guest_session_id, regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g'),
    p_city_id, p_alert_scope, v_dedupe_key,
    p_date_mode, p_custom_date, p_time_preference, 'active'
  )
  on conflict (guest_session_id, dedupe_key) where guest_session_id is not null
  do update set status = 'active', updated_at = now()
  returning id into v_alert_id;

  if v_theatre_count > 0 then
    insert into public.mth_alert_theatres (alert_id, theatre_id)
    select v_alert_id, requested.id
    from unnest(v_theatre_ids) as requested(id)
    on conflict (alert_id, theatre_id) do nothing;
  end if;

  return v_alert_id;
end;
$$;

revoke all on function public.mth_create_guest_session(text, text) from public, anon, authenticated;
revoke all on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) from public, anon, authenticated;
grant execute on function public.mth_create_guest_session(text, text) to service_role;
grant execute on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) to service_role;
),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

create index if not exists mth_guest_session_rate_limits_window_idx
  on public.mth_guest_session_rate_limits (window_started_at);

alter table public.mth_guest_sessions enable row level security;
alter table public.mth_guest_session_rate_limits enable row level security;

revoke all privileges on table public.mth_guest_sessions from public, anon, authenticated;
revoke all privileges on table public.mth_guest_session_rate_limits from public, anon, authenticated;
grant all privileges on table public.mth_guest_sessions to service_role;
grant all privileges on table public.mth_guest_session_rate_limits to service_role;

-- Guest alerts are owned by a server-issued guest session rather than auth.users.
alter table public.mth_user_alerts
  alter column user_id drop not null;

alter table public.mth_user_alerts
  add column if not exists guest_session_id uuid
    references public.mth_guest_sessions(id) on delete cascade;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'mth_user_alerts_exactly_one_owner_check'
      and conrelid = 'public.mth_user_alerts'::regclass
  ) then
    alter table public.mth_user_alerts
      add constraint mth_user_alerts_exactly_one_owner_check
      check (num_nonnulls(user_id, guest_session_id) = 1);
  end if;
end;
$$;

alter table public.mth_user_alerts
  add column if not exists dedupe_key text;

update public.mth_user_alerts a
set dedupe_key = md5(concat_ws(
  '|',
  coalesce(a.user_id::text, ''),
  coalesce(a.guest_session_id::text, ''),
  lower(regexp_replace(btrim(a.movie_title), '\s+', ' ', 'g')),
  coalesce(a.city_id::text, ''),
  a.alert_scope,
  a.date_mode,
  coalesce(a.custom_date::text, ''),
  a.time_preference,
  coalesce((
    select string_agg(at.theatre_id::text, ',' order by at.theatre_id)
    from public.mth_alert_theatres at
    where at.alert_id = a.id
  ), '')
))
where a.dedupe_key is null;

alter table public.mth_user_alerts
  alter column dedupe_key set not null;

create unique index if not exists mth_user_alerts_user_dedupe_uidx
  on public.mth_user_alerts (user_id, dedupe_key)
  where user_id is not null;

create unique index if not exists mth_user_alerts_guest_dedupe_uidx
  on public.mth_user_alerts (guest_session_id, dedupe_key)
  where guest_session_id is not null;

create index if not exists mth_user_alerts_guest_status_idx
  on public.mth_user_alerts (guest_session_id, status, created_at desc)
  where guest_session_id is not null;

-- Guest-owned alert rows are accessible only through trusted server routes.
-- Keep direct client access revoked even though owner-scoped Auth policies exist.
revoke all privileges on table public.mth_user_alerts from public, anon, authenticated;
revoke all privileges on table public.mth_alert_theatres from public, anon, authenticated;
grant all privileges on table public.mth_user_alerts to service_role;
grant all privileges on table public.mth_alert_theatres to service_role;

create or replace function public.mth_create_guest_session(
  p_token_hash text,
  p_ip_hash text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_attempt_count integer;
  v_session_id uuid;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid guest session request.' using errcode = '22023';
  end if;

  insert into public.mth_guest_session_rate_limits as limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set
    request_count = case
      when limits.window_started_at < now() - interval '1 hour' then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at < now() - interval '1 hour' then now()
      else limits.window_started_at
    end
  returning request_count into v_attempt_count;

  if v_attempt_count > 10 then
    raise exception 'GUEST_SESSION_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.mth_guest_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '30 days')
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.mth_create_guest_alert(
  p_guest_session_id uuid,
  p_movie_title text,
  p_city_id uuid,
  p_alert_scope text,
  p_theatre_ids uuid[],
  p_date_mode text,
  p_custom_date date,
  p_time_preference text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_theatre_ids uuid[] := '{}'::uuid[];
  v_theatre_count integer := 0;
  v_dedupe_key text;
  v_alert_id uuid;
begin
  perform 1
  from public.mth_guest_sessions
  where id = p_guest_session_id
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Guest session is invalid or expired.' using errcode = '28000';
  end if;

  if p_movie_title is null or length(btrim(p_movie_title)) < 2 or length(btrim(p_movie_title)) > 120 then
    raise exception 'Movie title must contain 2 to 120 characters.' using errcode = '22023';
  end if;

  if p_city_id is null or not exists (
    select 1 from public.mth_cities
    where id = p_city_id and is_enabled = true
  ) then
    raise exception 'Selected city is unavailable.' using errcode = '22023';
  end if;

  if p_alert_scope is null or p_alert_scope not in ('city_wide', 'cinema_specific') then
    raise exception 'Invalid alert scope.' using errcode = '22023';
  end if;

  if p_date_mode is null or p_date_mode not in ('premiere', 'opening_day', 'weekend', 'custom', 'any') then
    raise exception 'Invalid date preference.' using errcode = '22023';
  end if;

  if (p_date_mode = 'custom' and (p_custom_date is null or p_custom_date < current_date))
     or (p_date_mode <> 'custom' and p_custom_date is not null) then
    raise exception 'Invalid custom date.' using errcode = '22023';
  end if;

  if p_time_preference is null or p_time_preference not in ('any', 'morning', 'afternoon', 'evening', 'night') then
    raise exception 'Invalid time preference.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct requested.id order by requested.id), '{}'::uuid[])
    into v_theatre_ids
  from unnest(coalesce(p_theatre_ids, '{}'::uuid[])) as requested(id);

  v_theatre_count := coalesce(cardinality(v_theatre_ids), 0);

  if v_theatre_count > 20 then
    raise exception 'A cinema-specific alert can target at most 20 cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'city_wide' and v_theatre_count <> 0 then
    raise exception 'City-wide alerts cannot include individual cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'cinema_specific' and v_theatre_count = 0 then
    raise exception 'Choose at least one cinema for a cinema-specific alert.' using errcode = '22023';
  end if;

  if v_theatre_count > 0 and exists (
    select 1
    from unnest(v_theatre_ids) as requested(id)
    left join public.mth_theatres t
      on t.id = requested.id
     and t.city_id = p_city_id
     and t.is_enabled = true
    where t.id is null
  ) then
    raise exception 'One or more selected cinemas are unavailable in this city.' using errcode = '22023';
  end if;

  v_dedupe_key := md5(concat_ws(
    '|',
    p_guest_session_id::text,
    lower(regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g')),
    p_city_id::text,
    p_alert_scope,
    p_date_mode,
    coalesce(p_custom_date::text, ''),
    p_time_preference,
    array_to_string(v_theatre_ids, ',')
  ));

  if not exists (
    select 1 from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and dedupe_key = v_dedupe_key
  ) and (
    select count(*) from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and status in ('active', 'paused')
  ) >= 100 then
    raise exception 'A guest watchlist can contain at most 100 active or paused alerts.' using errcode = '22023';
  end if;

  insert into public.mth_user_alerts (
    user_id, guest_session_id, movie_title, city_id, alert_scope, dedupe_key,
    date_mode, custom_date, time_preference, status
  )
  values (
    null, p_guest_session_id, regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g'),
    p_city_id, p_alert_scope, v_dedupe_key,
    p_date_mode, p_custom_date, p_time_preference, 'active'
  )
  on conflict (guest_session_id, dedupe_key) where guest_session_id is not null
  do update set status = 'active', updated_at = now()
  returning id into v_alert_id;

  if v_theatre_count > 0 then
    insert into public.mth_alert_theatres (alert_id, theatre_id)
    select v_alert_id, requested.id
    from unnest(v_theatre_ids) as requested(id)
    on conflict (alert_id, theatre_id) do nothing;
  end if;

  return v_alert_id;
end;
$$;

revoke all on function public.mth_create_guest_session(text, text) from public, anon, authenticated;
revoke all on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) from public, anon, authenticated;
grant execute on function public.mth_create_guest_session(text, text) to service_role;
grant execute on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) to service_role;

     or p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64} (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set
    request_count = case
      when limits.window_started_at < now() - interval '1 hour' then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at < now() - interval '1 hour' then now()
      else limits.window_started_at
    end
  returning request_count into v_attempt_count;

  if v_attempt_count > 10 then
    raise exception 'GUEST_SESSION_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.mth_guest_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '30 days')
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.mth_create_guest_alert(
  p_guest_session_id uuid,
  p_movie_title text,
  p_city_id uuid,
  p_alert_scope text,
  p_theatre_ids uuid[],
  p_date_mode text,
  p_custom_date date,
  p_time_preference text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_theatre_ids uuid[] := '{}'::uuid[];
  v_theatre_count integer := 0;
  v_dedupe_key text;
  v_alert_id uuid;
begin
  perform 1
  from public.mth_guest_sessions
  where id = p_guest_session_id
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Guest session is invalid or expired.' using errcode = '28000';
  end if;

  if p_movie_title is null or length(btrim(p_movie_title)) < 2 or length(btrim(p_movie_title)) > 120 then
    raise exception 'Movie title must contain 2 to 120 characters.' using errcode = '22023';
  end if;

  if p_city_id is null or not exists (
    select 1 from public.mth_cities
    where id = p_city_id and is_enabled = true
  ) then
    raise exception 'Selected city is unavailable.' using errcode = '22023';
  end if;

  if p_alert_scope is null or p_alert_scope not in ('city_wide', 'cinema_specific') then
    raise exception 'Invalid alert scope.' using errcode = '22023';
  end if;

  if p_date_mode is null or p_date_mode not in ('premiere', 'opening_day', 'weekend', 'custom', 'any') then
    raise exception 'Invalid date preference.' using errcode = '22023';
  end if;

  if (p_date_mode = 'custom' and (p_custom_date is null or p_custom_date < current_date))
     or (p_date_mode <> 'custom' and p_custom_date is not null) then
    raise exception 'Invalid custom date.' using errcode = '22023';
  end if;

  if p_time_preference is null or p_time_preference not in ('any', 'morning', 'afternoon', 'evening', 'night') then
    raise exception 'Invalid time preference.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct requested.id order by requested.id), '{}'::uuid[])
    into v_theatre_ids
  from unnest(coalesce(p_theatre_ids, '{}'::uuid[])) as requested(id);

  v_theatre_count := coalesce(cardinality(v_theatre_ids), 0);

  if v_theatre_count > 20 then
    raise exception 'A cinema-specific alert can target at most 20 cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'city_wide' and v_theatre_count <> 0 then
    raise exception 'City-wide alerts cannot include individual cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'cinema_specific' and v_theatre_count = 0 then
    raise exception 'Choose at least one cinema for a cinema-specific alert.' using errcode = '22023';
  end if;

  if v_theatre_count > 0 and exists (
    select 1
    from unnest(v_theatre_ids) as requested(id)
    left join public.mth_theatres t
      on t.id = requested.id
     and t.city_id = p_city_id
     and t.is_enabled = true
    where t.id is null
  ) then
    raise exception 'One or more selected cinemas are unavailable in this city.' using errcode = '22023';
  end if;

  v_dedupe_key := md5(concat_ws(
    '|',
    p_guest_session_id::text,
    lower(regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g')),
    p_city_id::text,
    p_alert_scope,
    p_date_mode,
    coalesce(p_custom_date::text, ''),
    p_time_preference,
    array_to_string(v_theatre_ids, ',')
  ));

  if not exists (
    select 1 from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and dedupe_key = v_dedupe_key
  ) and (
    select count(*) from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and status in ('active', 'paused')
  ) >= 100 then
    raise exception 'A guest watchlist can contain at most 100 active or paused alerts.' using errcode = '22023';
  end if;

  insert into public.mth_user_alerts (
    user_id, guest_session_id, movie_title, city_id, alert_scope, dedupe_key,
    date_mode, custom_date, time_preference, status
  )
  values (
    null, p_guest_session_id, regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g'),
    p_city_id, p_alert_scope, v_dedupe_key,
    p_date_mode, p_custom_date, p_time_preference, 'active'
  )
  on conflict (guest_session_id, dedupe_key) where guest_session_id is not null
  do update set status = 'active', updated_at = now()
  returning id into v_alert_id;

  if v_theatre_count > 0 then
    insert into public.mth_alert_theatres (alert_id, theatre_id)
    select v_alert_id, requested.id
    from unnest(v_theatre_ids) as requested(id)
    on conflict (alert_id, theatre_id) do nothing;
  end if;

  return v_alert_id;
end;
$$;

revoke all on function public.mth_create_guest_session(text, text) from public, anon, authenticated;
revoke all on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) from public, anon, authenticated;
grant execute on function public.mth_create_guest_session(text, text) to service_role;
grant execute on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) to service_role;
),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

create index if not exists mth_guest_session_rate_limits_window_idx
  on public.mth_guest_session_rate_limits (window_started_at);

alter table public.mth_guest_sessions enable row level security;
alter table public.mth_guest_session_rate_limits enable row level security;

revoke all privileges on table public.mth_guest_sessions from public, anon, authenticated;
revoke all privileges on table public.mth_guest_session_rate_limits from public, anon, authenticated;
grant all privileges on table public.mth_guest_sessions to service_role;
grant all privileges on table public.mth_guest_session_rate_limits to service_role;

-- Guest alerts are owned by a server-issued guest session rather than auth.users.
alter table public.mth_user_alerts
  alter column user_id drop not null;

alter table public.mth_user_alerts
  add column if not exists guest_session_id uuid
    references public.mth_guest_sessions(id) on delete cascade;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'mth_user_alerts_exactly_one_owner_check'
      and conrelid = 'public.mth_user_alerts'::regclass
  ) then
    alter table public.mth_user_alerts
      add constraint mth_user_alerts_exactly_one_owner_check
      check (num_nonnulls(user_id, guest_session_id) = 1);
  end if;
end;
$$;

alter table public.mth_user_alerts
  add column if not exists dedupe_key text;

update public.mth_user_alerts a
set dedupe_key = md5(concat_ws(
  '|',
  coalesce(a.user_id::text, ''),
  coalesce(a.guest_session_id::text, ''),
  lower(regexp_replace(btrim(a.movie_title), '\s+', ' ', 'g')),
  coalesce(a.city_id::text, ''),
  a.alert_scope,
  a.date_mode,
  coalesce(a.custom_date::text, ''),
  a.time_preference,
  coalesce((
    select string_agg(at.theatre_id::text, ',' order by at.theatre_id)
    from public.mth_alert_theatres at
    where at.alert_id = a.id
  ), '')
))
where a.dedupe_key is null;

alter table public.mth_user_alerts
  alter column dedupe_key set not null;

create unique index if not exists mth_user_alerts_user_dedupe_uidx
  on public.mth_user_alerts (user_id, dedupe_key)
  where user_id is not null;

create unique index if not exists mth_user_alerts_guest_dedupe_uidx
  on public.mth_user_alerts (guest_session_id, dedupe_key)
  where guest_session_id is not null;

create index if not exists mth_user_alerts_guest_status_idx
  on public.mth_user_alerts (guest_session_id, status, created_at desc)
  where guest_session_id is not null;

-- Guest-owned alert rows are accessible only through trusted server routes.
-- Keep direct client access revoked even though owner-scoped Auth policies exist.
revoke all privileges on table public.mth_user_alerts from public, anon, authenticated;
revoke all privileges on table public.mth_alert_theatres from public, anon, authenticated;
grant all privileges on table public.mth_user_alerts to service_role;
grant all privileges on table public.mth_alert_theatres to service_role;

create or replace function public.mth_create_guest_session(
  p_token_hash text,
  p_ip_hash text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_attempt_count integer;
  v_session_id uuid;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid guest session request.' using errcode = '22023';
  end if;

  insert into public.mth_guest_session_rate_limits as limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set
    request_count = case
      when limits.window_started_at < now() - interval '1 hour' then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at < now() - interval '1 hour' then now()
      else limits.window_started_at
    end
  returning request_count into v_attempt_count;

  if v_attempt_count > 10 then
    raise exception 'GUEST_SESSION_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.mth_guest_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '30 days')
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.mth_create_guest_alert(
  p_guest_session_id uuid,
  p_movie_title text,
  p_city_id uuid,
  p_alert_scope text,
  p_theatre_ids uuid[],
  p_date_mode text,
  p_custom_date date,
  p_time_preference text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_theatre_ids uuid[] := '{}'::uuid[];
  v_theatre_count integer := 0;
  v_dedupe_key text;
  v_alert_id uuid;
begin
  perform 1
  from public.mth_guest_sessions
  where id = p_guest_session_id
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Guest session is invalid or expired.' using errcode = '28000';
  end if;

  if p_movie_title is null or length(btrim(p_movie_title)) < 2 or length(btrim(p_movie_title)) > 120 then
    raise exception 'Movie title must contain 2 to 120 characters.' using errcode = '22023';
  end if;

  if p_city_id is null or not exists (
    select 1 from public.mth_cities
    where id = p_city_id and is_enabled = true
  ) then
    raise exception 'Selected city is unavailable.' using errcode = '22023';
  end if;

  if p_alert_scope is null or p_alert_scope not in ('city_wide', 'cinema_specific') then
    raise exception 'Invalid alert scope.' using errcode = '22023';
  end if;

  if p_date_mode is null or p_date_mode not in ('premiere', 'opening_day', 'weekend', 'custom', 'any') then
    raise exception 'Invalid date preference.' using errcode = '22023';
  end if;

  if (p_date_mode = 'custom' and (p_custom_date is null or p_custom_date < current_date))
     or (p_date_mode <> 'custom' and p_custom_date is not null) then
    raise exception 'Invalid custom date.' using errcode = '22023';
  end if;

  if p_time_preference is null or p_time_preference not in ('any', 'morning', 'afternoon', 'evening', 'night') then
    raise exception 'Invalid time preference.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct requested.id order by requested.id), '{}'::uuid[])
    into v_theatre_ids
  from unnest(coalesce(p_theatre_ids, '{}'::uuid[])) as requested(id);

  v_theatre_count := coalesce(cardinality(v_theatre_ids), 0);

  if v_theatre_count > 20 then
    raise exception 'A cinema-specific alert can target at most 20 cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'city_wide' and v_theatre_count <> 0 then
    raise exception 'City-wide alerts cannot include individual cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'cinema_specific' and v_theatre_count = 0 then
    raise exception 'Choose at least one cinema for a cinema-specific alert.' using errcode = '22023';
  end if;

  if v_theatre_count > 0 and exists (
    select 1
    from unnest(v_theatre_ids) as requested(id)
    left join public.mth_theatres t
      on t.id = requested.id
     and t.city_id = p_city_id
     and t.is_enabled = true
    where t.id is null
  ) then
    raise exception 'One or more selected cinemas are unavailable in this city.' using errcode = '22023';
  end if;

  v_dedupe_key := md5(concat_ws(
    '|',
    p_guest_session_id::text,
    lower(regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g')),
    p_city_id::text,
    p_alert_scope,
    p_date_mode,
    coalesce(p_custom_date::text, ''),
    p_time_preference,
    array_to_string(v_theatre_ids, ',')
  ));

  if not exists (
    select 1 from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and dedupe_key = v_dedupe_key
  ) and (
    select count(*) from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and status in ('active', 'paused')
  ) >= 100 then
    raise exception 'A guest watchlist can contain at most 100 active or paused alerts.' using errcode = '22023';
  end if;

  insert into public.mth_user_alerts (
    user_id, guest_session_id, movie_title, city_id, alert_scope, dedupe_key,
    date_mode, custom_date, time_preference, status
  )
  values (
    null, p_guest_session_id, regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g'),
    p_city_id, p_alert_scope, v_dedupe_key,
    p_date_mode, p_custom_date, p_time_preference, 'active'
  )
  on conflict (guest_session_id, dedupe_key) where guest_session_id is not null
  do update set status = 'active', updated_at = now()
  returning id into v_alert_id;

  if v_theatre_count > 0 then
    insert into public.mth_alert_theatres (alert_id, theatre_id)
    select v_alert_id, requested.id
    from unnest(v_theatre_ids) as requested(id)
    on conflict (alert_id, theatre_id) do nothing;
  end if;

  return v_alert_id;
end;
$$;

revoke all on function public.mth_create_guest_session(text, text) from public, anon, authenticated;
revoke all on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) from public, anon, authenticated;
grant execute on function public.mth_create_guest_session(text, text) to service_role;
grant execute on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) to service_role;
 then
    raise exception 'Invalid guest session request.' using errcode = '22023';
  end if;

  -- Opportunistic bounded cleanup; no paid scheduler or cross-project job required.
  delete from public.mth_guest_sessions
  where id in (
    select id from public.mth_guest_sessions
    where expires_at < now() - interval '7 days'
       or revoked_at < now() - interval '7 days'
    order by expires_at
    limit 100
  );

  delete from public.mth_guest_session_rate_limits
  where ip_hash in (
    select ip_hash from public.mth_guest_session_rate_limits
    where window_started_at < now() - interval '7 days'
    order by window_started_at
    limit 100
  );

  insert into public.mth_guest_session_rate_limits as limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set
    request_count = case
      when limits.window_started_at < now() - interval '1 hour' then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at < now() - interval '1 hour' then now()
      else limits.window_started_at
    end
  returning request_count into v_attempt_count;

  if v_attempt_count > 10 then
    raise exception 'GUEST_SESSION_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.mth_guest_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '30 days')
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.mth_create_guest_alert(
  p_guest_session_id uuid,
  p_movie_title text,
  p_city_id uuid,
  p_alert_scope text,
  p_theatre_ids uuid[],
  p_date_mode text,
  p_custom_date date,
  p_time_preference text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_theatre_ids uuid[] := '{}'::uuid[];
  v_theatre_count integer := 0;
  v_dedupe_key text;
  v_alert_id uuid;
begin
  perform 1
  from public.mth_guest_sessions
  where id = p_guest_session_id
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Guest session is invalid or expired.' using errcode = '28000';
  end if;

  if p_movie_title is null or length(btrim(p_movie_title)) < 2 or length(btrim(p_movie_title)) > 120 then
    raise exception 'Movie title must contain 2 to 120 characters.' using errcode = '22023';
  end if;

  if p_city_id is null or not exists (
    select 1 from public.mth_cities
    where id = p_city_id and is_enabled = true
  ) then
    raise exception 'Selected city is unavailable.' using errcode = '22023';
  end if;

  if p_alert_scope is null or p_alert_scope not in ('city_wide', 'cinema_specific') then
    raise exception 'Invalid alert scope.' using errcode = '22023';
  end if;

  if p_date_mode is null or p_date_mode not in ('premiere', 'opening_day', 'weekend', 'custom', 'any') then
    raise exception 'Invalid date preference.' using errcode = '22023';
  end if;

  if (p_date_mode = 'custom' and (p_custom_date is null or p_custom_date < current_date))
     or (p_date_mode <> 'custom' and p_custom_date is not null) then
    raise exception 'Invalid custom date.' using errcode = '22023';
  end if;

  if p_time_preference is null or p_time_preference not in ('any', 'morning', 'afternoon', 'evening', 'night') then
    raise exception 'Invalid time preference.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct requested.id order by requested.id), '{}'::uuid[])
    into v_theatre_ids
  from unnest(coalesce(p_theatre_ids, '{}'::uuid[])) as requested(id);

  v_theatre_count := coalesce(cardinality(v_theatre_ids), 0);

  if v_theatre_count > 20 then
    raise exception 'A cinema-specific alert can target at most 20 cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'city_wide' and v_theatre_count <> 0 then
    raise exception 'City-wide alerts cannot include individual cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'cinema_specific' and v_theatre_count = 0 then
    raise exception 'Choose at least one cinema for a cinema-specific alert.' using errcode = '22023';
  end if;

  if v_theatre_count > 0 and exists (
    select 1
    from unnest(v_theatre_ids) as requested(id)
    left join public.mth_theatres t
      on t.id = requested.id
     and t.city_id = p_city_id
     and t.is_enabled = true
    where t.id is null
  ) then
    raise exception 'One or more selected cinemas are unavailable in this city.' using errcode = '22023';
  end if;

  v_dedupe_key := md5(concat_ws(
    '|',
    p_guest_session_id::text,
    lower(regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g')),
    p_city_id::text,
    p_alert_scope,
    p_date_mode,
    coalesce(p_custom_date::text, ''),
    p_time_preference,
    array_to_string(v_theatre_ids, ',')
  ));

  if not exists (
    select 1 from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and dedupe_key = v_dedupe_key
  ) and (
    select count(*) from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and status in ('active', 'paused')
  ) >= 100 then
    raise exception 'A guest watchlist can contain at most 100 active or paused alerts.' using errcode = '22023';
  end if;

  insert into public.mth_user_alerts (
    user_id, guest_session_id, movie_title, city_id, alert_scope, dedupe_key,
    date_mode, custom_date, time_preference, status
  )
  values (
    null, p_guest_session_id, regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g'),
    p_city_id, p_alert_scope, v_dedupe_key,
    p_date_mode, p_custom_date, p_time_preference, 'active'
  )
  on conflict (guest_session_id, dedupe_key) where guest_session_id is not null
  do update set status = 'active', updated_at = now()
  returning id into v_alert_id;

  if v_theatre_count > 0 then
    insert into public.mth_alert_theatres (alert_id, theatre_id)
    select v_alert_id, requested.id
    from unnest(v_theatre_ids) as requested(id)
    on conflict (alert_id, theatre_id) do nothing;
  end if;

  return v_alert_id;
end;
$$;

revoke all on function public.mth_create_guest_session(text, text) from public, anon, authenticated;
revoke all on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) from public, anon, authenticated;
grant execute on function public.mth_create_guest_session(text, text) to service_role;
grant execute on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) to service_role;
),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

create index if not exists mth_guest_session_rate_limits_window_idx
  on public.mth_guest_session_rate_limits (window_started_at);

alter table public.mth_guest_sessions enable row level security;
alter table public.mth_guest_session_rate_limits enable row level security;

revoke all privileges on table public.mth_guest_sessions from public, anon, authenticated;
revoke all privileges on table public.mth_guest_session_rate_limits from public, anon, authenticated;
grant all privileges on table public.mth_guest_sessions to service_role;
grant all privileges on table public.mth_guest_session_rate_limits to service_role;

-- Guest alerts are owned by a server-issued guest session rather than auth.users.
alter table public.mth_user_alerts
  alter column user_id drop not null;

alter table public.mth_user_alerts
  add column if not exists guest_session_id uuid
    references public.mth_guest_sessions(id) on delete cascade;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'mth_user_alerts_exactly_one_owner_check'
      and conrelid = 'public.mth_user_alerts'::regclass
  ) then
    alter table public.mth_user_alerts
      add constraint mth_user_alerts_exactly_one_owner_check
      check (num_nonnulls(user_id, guest_session_id) = 1);
  end if;
end;
$$;

alter table public.mth_user_alerts
  add column if not exists dedupe_key text;

update public.mth_user_alerts a
set dedupe_key = md5(concat_ws(
  '|',
  coalesce(a.user_id::text, ''),
  coalesce(a.guest_session_id::text, ''),
  lower(regexp_replace(btrim(a.movie_title), '\s+', ' ', 'g')),
  coalesce(a.city_id::text, ''),
  a.alert_scope,
  a.date_mode,
  coalesce(a.custom_date::text, ''),
  a.time_preference,
  coalesce((
    select string_agg(at.theatre_id::text, ',' order by at.theatre_id)
    from public.mth_alert_theatres at
    where at.alert_id = a.id
  ), '')
))
where a.dedupe_key is null;

alter table public.mth_user_alerts
  alter column dedupe_key set not null;

create unique index if not exists mth_user_alerts_user_dedupe_uidx
  on public.mth_user_alerts (user_id, dedupe_key)
  where user_id is not null;

create unique index if not exists mth_user_alerts_guest_dedupe_uidx
  on public.mth_user_alerts (guest_session_id, dedupe_key)
  where guest_session_id is not null;

create index if not exists mth_user_alerts_guest_status_idx
  on public.mth_user_alerts (guest_session_id, status, created_at desc)
  where guest_session_id is not null;

-- Guest-owned alert rows are accessible only through trusted server routes.
-- Keep direct client access revoked even though owner-scoped Auth policies exist.
revoke all privileges on table public.mth_user_alerts from public, anon, authenticated;
revoke all privileges on table public.mth_alert_theatres from public, anon, authenticated;
grant all privileges on table public.mth_user_alerts to service_role;
grant all privileges on table public.mth_alert_theatres to service_role;

create or replace function public.mth_create_guest_session(
  p_token_hash text,
  p_ip_hash text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_attempt_count integer;
  v_session_id uuid;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid guest session request.' using errcode = '22023';
  end if;

  insert into public.mth_guest_session_rate_limits as limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
  set
    request_count = case
      when limits.window_started_at < now() - interval '1 hour' then 1
      else limits.request_count + 1
    end,
    window_started_at = case
      when limits.window_started_at < now() - interval '1 hour' then now()
      else limits.window_started_at
    end
  returning request_count into v_attempt_count;

  if v_attempt_count > 10 then
    raise exception 'GUEST_SESSION_RATE_LIMITED' using errcode = 'P0001';
  end if;

  insert into public.mth_guest_sessions (token_hash, expires_at)
  values (p_token_hash, now() + interval '30 days')
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.mth_create_guest_alert(
  p_guest_session_id uuid,
  p_movie_title text,
  p_city_id uuid,
  p_alert_scope text,
  p_theatre_ids uuid[],
  p_date_mode text,
  p_custom_date date,
  p_time_preference text
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_theatre_ids uuid[] := '{}'::uuid[];
  v_theatre_count integer := 0;
  v_dedupe_key text;
  v_alert_id uuid;
begin
  perform 1
  from public.mth_guest_sessions
  where id = p_guest_session_id
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Guest session is invalid or expired.' using errcode = '28000';
  end if;

  if p_movie_title is null or length(btrim(p_movie_title)) < 2 or length(btrim(p_movie_title)) > 120 then
    raise exception 'Movie title must contain 2 to 120 characters.' using errcode = '22023';
  end if;

  if p_city_id is null or not exists (
    select 1 from public.mth_cities
    where id = p_city_id and is_enabled = true
  ) then
    raise exception 'Selected city is unavailable.' using errcode = '22023';
  end if;

  if p_alert_scope is null or p_alert_scope not in ('city_wide', 'cinema_specific') then
    raise exception 'Invalid alert scope.' using errcode = '22023';
  end if;

  if p_date_mode is null or p_date_mode not in ('premiere', 'opening_day', 'weekend', 'custom', 'any') then
    raise exception 'Invalid date preference.' using errcode = '22023';
  end if;

  if (p_date_mode = 'custom' and (p_custom_date is null or p_custom_date < current_date))
     or (p_date_mode <> 'custom' and p_custom_date is not null) then
    raise exception 'Invalid custom date.' using errcode = '22023';
  end if;

  if p_time_preference is null or p_time_preference not in ('any', 'morning', 'afternoon', 'evening', 'night') then
    raise exception 'Invalid time preference.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct requested.id order by requested.id), '{}'::uuid[])
    into v_theatre_ids
  from unnest(coalesce(p_theatre_ids, '{}'::uuid[])) as requested(id);

  v_theatre_count := coalesce(cardinality(v_theatre_ids), 0);

  if v_theatre_count > 20 then
    raise exception 'A cinema-specific alert can target at most 20 cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'city_wide' and v_theatre_count <> 0 then
    raise exception 'City-wide alerts cannot include individual cinemas.' using errcode = '22023';
  end if;

  if p_alert_scope = 'cinema_specific' and v_theatre_count = 0 then
    raise exception 'Choose at least one cinema for a cinema-specific alert.' using errcode = '22023';
  end if;

  if v_theatre_count > 0 and exists (
    select 1
    from unnest(v_theatre_ids) as requested(id)
    left join public.mth_theatres t
      on t.id = requested.id
     and t.city_id = p_city_id
     and t.is_enabled = true
    where t.id is null
  ) then
    raise exception 'One or more selected cinemas are unavailable in this city.' using errcode = '22023';
  end if;

  v_dedupe_key := md5(concat_ws(
    '|',
    p_guest_session_id::text,
    lower(regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g')),
    p_city_id::text,
    p_alert_scope,
    p_date_mode,
    coalesce(p_custom_date::text, ''),
    p_time_preference,
    array_to_string(v_theatre_ids, ',')
  ));

  if not exists (
    select 1 from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and dedupe_key = v_dedupe_key
  ) and (
    select count(*) from public.mth_user_alerts
    where guest_session_id = p_guest_session_id and status in ('active', 'paused')
  ) >= 100 then
    raise exception 'A guest watchlist can contain at most 100 active or paused alerts.' using errcode = '22023';
  end if;

  insert into public.mth_user_alerts (
    user_id, guest_session_id, movie_title, city_id, alert_scope, dedupe_key,
    date_mode, custom_date, time_preference, status
  )
  values (
    null, p_guest_session_id, regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g'),
    p_city_id, p_alert_scope, v_dedupe_key,
    p_date_mode, p_custom_date, p_time_preference, 'active'
  )
  on conflict (guest_session_id, dedupe_key) where guest_session_id is not null
  do update set status = 'active', updated_at = now()
  returning id into v_alert_id;

  if v_theatre_count > 0 then
    insert into public.mth_alert_theatres (alert_id, theatre_id)
    select v_alert_id, requested.id
    from unnest(v_theatre_ids) as requested(id)
    on conflict (alert_id, theatre_id) do nothing;
  end if;

  return v_alert_id;
end;
$$;

revoke all on function public.mth_create_guest_session(text, text) from public, anon, authenticated;
revoke all on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) from public, anon, authenticated;
grant execute on function public.mth_create_guest_session(text, text) to service_role;
grant execute on function public.mth_create_guest_alert(uuid, text, uuid, text, uuid[], text, date, text) to service_role;
