-- Booking Tracker domain schema. Provider polling remains disabled.
alter table public.mth_user_alerts add column if not exists alert_scope text not null default 'city_wide';
do $$ begin
 if not exists (select 1 from pg_constraint where conname='mth_user_alerts_alert_scope_check' and conrelid='public.mth_user_alerts'::regclass) then
  alter table public.mth_user_alerts add constraint mth_user_alerts_alert_scope_check check (alert_scope in ('city_wide','cinema_specific'));
 end if;
end $$;
create table if not exists public.mth_provider_regions (
 id uuid primary key default gen_random_uuid(), provider_id uuid not null references public.mth_booking_providers(id) on delete restrict,
 provider_region_code text not null, region_name text not null, city_id uuid references public.mth_cities(id) on delete set null,
 last_synced_at timestamptz, created_at timestamptz not null default now(), unique(provider_id,provider_region_code)
);
create table if not exists public.mth_cinema_provider_mappings (
 id uuid primary key default gen_random_uuid(), provider_id uuid not null references public.mth_booking_providers(id) on delete restrict,
 theatre_id uuid not null references public.mth_theatres(id) on delete cascade, provider_venue_code text not null,
 is_active boolean not null default true, last_verified_at timestamptz, created_at timestamptz not null default now(),
 unique(provider_id,provider_venue_code)
);
create table if not exists public.mth_provider_movie_mappings (
 id uuid primary key default gen_random_uuid(), provider_id uuid not null references public.mth_booking_providers(id) on delete restrict,
 movie_id uuid not null references public.mth_movies(id) on delete cascade, provider_event_code text not null,
 provider_title text not null, provider_language text, first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(), is_active boolean not null default true,
 unique(provider_id,provider_event_code)
);
create table if not exists public.mth_provider_showtimes (
 id uuid primary key default gen_random_uuid(), provider_id uuid not null references public.mth_booking_providers(id) on delete restrict,
 theatre_id uuid not null references public.mth_theatres(id) on delete cascade, movie_id uuid not null references public.mth_movies(id) on delete cascade,
 provider_session_id text not null, show_date date not null, starts_at timestamptz, booking_url text,
 availability text not null default 'unknown' check (availability in ('available','unavailable','unknown','stale')),
 observed_at timestamptz not null, response_fingerprint text,
 unique(provider_id,theatre_id,provider_session_id,show_date)
);
create index if not exists mth_provider_showtimes_movie_date_idx on public.mth_provider_showtimes(movie_id,show_date,availability);
create table if not exists public.mth_booking_status_snapshots (
 id uuid primary key default gen_random_uuid(), monitoring_target_id uuid not null references public.mth_monitoring_targets(id) on delete cascade,
 booking_status text not null check (booking_status in ('UNKNOWN','NOT_DETECTED','DETECTED','VERIFIED_OPEN','STALE')),
 observed_at timestamptz not null, session_ids text[] not null default '{}', response_fingerprint text
);
create index if not exists mth_booking_status_snapshots_target_idx on public.mth_booking_status_snapshots(monitoring_target_id,observed_at desc);
create table if not exists public.mth_booking_status_events (
 id uuid primary key default gen_random_uuid(), monitoring_target_id uuid not null references public.mth_monitoring_targets(id) on delete cascade,
 event_key text not null unique, event_type text not null check (event_type in ('booking_opened','new_showtime')),
 session_ids text[] not null default '{}', detected_at timestamptz not null default now(), details jsonb not null default '{}'::jsonb
);
create index if not exists mth_booking_status_events_target_idx on public.mth_booking_status_events(monitoring_target_id,detected_at desc);
alter table public.mth_provider_regions enable row level security;
alter table public.mth_cinema_provider_mappings enable row level security;
alter table public.mth_provider_movie_mappings enable row level security;
alter table public.mth_provider_showtimes enable row level security;
alter table public.mth_booking_status_snapshots enable row level security;
alter table public.mth_booking_status_events enable row level security;
comment on column public.mth_user_alerts.alert_scope is 'city_wide covers monitored city cinemas; cinema_specific uses mth_alert_theatres.';
comment on table public.mth_booking_status_snapshots is 'Failed checks must be UNKNOWN or STALE, never NOT_DETECTED.';
comment on table public.mth_booking_status_events is 'Unique event_key prevents duplicate booking notifications.';
