-- Phase 3: secure cloud-backed watchlist preferences.
-- Anonymous Supabase Auth users use the authenticated role; RLS scopes rows to auth.uid().
-- This migration does not enable booking checks or notification delivery.

alter table public.mth_user_alerts
  add column if not exists dedupe_key text;

update public.mth_user_alerts a
set dedupe_key = md5(concat_ws(
  '|',
  a.user_id::text,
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
  on public.mth_user_alerts (user_id, dedupe_key);

-- Anonymous Auth users are authenticated; unauthenticated anon-key clients get no access.
grant select, insert, update, delete on public.mth_user_alerts to authenticated;
grant select, insert, delete on public.mth_alert_theatres to authenticated;

create or replace function public.mth_create_user_alert(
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
  v_user_id uuid := auth.uid();
  v_theatre_ids uuid[] := '{}'::uuid[];
  v_theatre_count integer := 0;
  v_dedupe_key text;
  v_alert_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication is required to save an alert.' using errcode = '28000';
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
    v_user_id::text,
    lower(regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g')),
    p_city_id::text,
    p_alert_scope,
    p_date_mode,
    coalesce(p_custom_date::text, ''),
    p_time_preference,
    array_to_string(v_theatre_ids, ',')
  ));

  insert into public.mth_user_alerts (
    user_id, movie_title, city_id, alert_scope, dedupe_key,
    date_mode, custom_date, time_preference, status
  )
  values (
    v_user_id, regexp_replace(btrim(p_movie_title), '\s+', ' ', 'g'),
    p_city_id, p_alert_scope, v_dedupe_key,
    p_date_mode, p_custom_date, p_time_preference, 'active'
  )
  on conflict (user_id, dedupe_key) do nothing
  returning id into v_alert_id;

  if v_alert_id is null then
    select id into v_alert_id
    from public.mth_user_alerts
    where user_id = v_user_id and dedupe_key = v_dedupe_key;
    return v_alert_id;
  end if;

  if v_theatre_count > 0 then
    insert into public.mth_alert_theatres (alert_id, theatre_id)
    select v_alert_id, requested.id
    from unnest(v_theatre_ids) as requested(id)
    on conflict (alert_id, theatre_id) do nothing;
  end if;

  return v_alert_id;
end;
$$;

revoke all on function public.mth_create_user_alert(text, uuid, text, uuid[], text, date, text) from public, anon;
grant execute on function public.mth_create_user_alert(text, uuid, text, uuid[], text, date, text) to authenticated;
