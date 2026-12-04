-- MovieTickHunt initial schema
-- Apply only to a Supabase project created on its free tier.
-- Provider polling and writes must use a trusted server/worker, never the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  state_name text,
  country_code text not null default 'IN' check (country_code = 'IN'),
  slug text not null unique,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  original_title text,
  language text,
  industry text,
  release_date date,
  synopsis text,
  poster_url text,
  source_name text,
  source_id text,
  source_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_name, source_id)
);

create index if not exists movies_title_search_idx
  on public.movies using gin (to_tsvector('simple', title));

create table if not exists public.theatres (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities(id) on delete restrict,
  name text not null,
  chain_name text,
  address text,
  source_name text,
  source_id text,
  source_url text,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (source_name, source_id)
);

create index if not exists theatres_city_name_idx
  on public.theatres (city_id, name);

create table if not exists public.booking_providers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  display_name text not null,
  integration_status text not null default 'unavailable'
    check (integration_status in ('unavailable', 'testing', 'active', 'disabled')),
  access_notes text,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id uuid references public.movies(id) on delete set null,
  movie_title text not null,
  city_id uuid references public.cities(id) on delete set null,
  date_mode text not null default 'any'
    check (date_mode in ('premiere', 'opening_day', 'weekend', 'custom', 'any')),
  custom_date date,
  time_preference text not null default 'any'
    check (time_preference in ('any', 'morning', 'afternoon', 'evening', 'night')),
  status text not null default 'active'
    check (status in ('active', 'paused', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (date_mode <> 'custom' or custom_date is not null)
);

create index if not exists user_alerts_user_status_idx
  on public.user_alerts (user_id, status, created_at desc);

create table if not exists public.alert_theatres (
  alert_id uuid not null references public.user_alerts(id) on delete cascade,
  theatre_id uuid not null references public.theatres(id) on delete cascade,
  primary key (alert_id, theatre_id)
);

-- One shared monitoring target can serve many user alert subscriptions.
create table if not exists public.monitoring_targets (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.booking_providers(id) on delete restrict,
  movie_id uuid not null references public.movies(id) on delete cascade,
  theatre_id uuid not null references public.theatres(id) on delete cascade,
  show_date date not null,
  enabled boolean not null default true,
  next_check_at timestamptz,
  last_checked_at timestamptz,
  last_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, movie_id, theatre_id, show_date)
);

create index if not exists monitoring_targets_due_idx
  on public.monitoring_targets (next_check_at)
  where enabled = true;

create table if not exists public.alert_monitoring_targets (
  alert_id uuid not null references public.user_alerts(id) on delete cascade,
  monitoring_target_id uuid not null references public.monitoring_targets(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (alert_id, monitoring_target_id)
);

create table if not exists public.availability_snapshots (
  id uuid primary key default gen_random_uuid(),
  monitoring_target_id uuid not null references public.monitoring_targets(id) on delete cascade,
  checked_at timestamptz not null default now(),
  booking_status text not null,
  payload jsonb not null default '{}'::jsonb,
  source_reference text
);

create index if not exists availability_snapshots_target_checked_idx
  on public.availability_snapshots (monitoring_target_id, checked_at desc);

create table if not exists public.availability_events (
  id uuid primary key default gen_random_uuid(),
  monitoring_target_id uuid not null references public.monitoring_targets(id) on delete cascade,
  event_key text not null unique,
  event_type text not null
    check (event_type in ('booking_opened', 'new_showtime', 'sold_out', 'availability_restored')),
  details jsonb not null default '{}'::jsonb,
  detected_at timestamptz not null default now()
);

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_id uuid references public.user_alerts(id) on delete set null,
  availability_event_id uuid references public.availability_events(id) on delete set null,
  channel text not null check (channel in ('telegram', 'web_push')),
  idempotency_key text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notification_deliveries_user_created_idx
  on public.notification_deliveries (user_id, created_at desc);

-- Row-level security: users can only access their own profile and alerts.
alter table public.profiles enable row level security;
alter table public.user_alerts enable row level security;
alter table public.alert_theatres enable row level security;
alter table public.notification_deliveries enable row level security;

-- Provider catalogue is readable by signed-in users. Writes are reserved for trusted admin tooling.
alter table public.cities enable row level security;
alter table public.movies enable row level security;
alter table public.theatres enable row level security;
alter table public.booking_providers enable row level security;

-- Internal monitoring tables are not exposed to client roles.
alter table public.monitoring_targets enable row level security;
alter table public.alert_monitoring_targets enable row level security;
alter table public.availability_snapshots enable row level security;
alter table public.availability_events enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = id);
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users can manage their own alerts"
  on public.user_alerts for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can view theatres attached to their alerts"
  on public.alert_theatres for select to authenticated
  using (exists (
    select 1 from public.user_alerts a
    where a.id = alert_id and a.user_id = auth.uid()
  ));
create policy "Users can attach theatres to their alerts"
  on public.alert_theatres for insert to authenticated
  with check (exists (
    select 1 from public.user_alerts a
    where a.id = alert_id and a.user_id = auth.uid()
  ));
create policy "Users can detach theatres from their alerts"
  on public.alert_theatres for delete to authenticated
  using (exists (
    select 1 from public.user_alerts a
    where a.id = alert_id and a.user_id = auth.uid()
  ));

create policy "Users can read their notification deliveries"
  on public.notification_deliveries for select to authenticated
  using (auth.uid() = user_id);

create policy "Authenticated users can read enabled cities"
  on public.cities for select to authenticated
  using (is_enabled = true);
create policy "Authenticated users can read published movies"
  on public.movies for select to authenticated
  using (is_published = true);
create policy "Authenticated users can read enabled theatres"
  on public.theatres for select to authenticated
  using (is_enabled = true);
create policy "Authenticated users can read enabled booking providers"
  on public.booking_providers for select to authenticated
  using (is_enabled = true);

-- No client policies are intentionally created for internal monitoring/event tables.
-- Service-role access belongs only in the trusted Node.js worker; never expose its key to browsers.
