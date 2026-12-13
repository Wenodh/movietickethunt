-- MovieTickHunt isolated schema objects (mth_*).
-- Safe to apply inside the shared Wenodh-Academy project; Academy tables are untouched.
-- Provider polling and writes must use a trusted server/worker, never the browser.

-- gen_random_uuid() is available in the existing Supabase PostgreSQL installation.

create table if not exists public.mth_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mth_cities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  state_name text,
  country_code text not null default 'IN' check (country_code = 'IN'),
  slug text not null unique,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.mth_movies (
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

create index if not exists mth_movies_title_search_idx
  on public.mth_movies using gin (to_tsvector('simple', title));

create table if not exists public.mth_theatres (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.mth_cities(id) on delete restrict,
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

create index if not exists mth_theatres_city_name_idx
  on public.mth_theatres (city_id, name);

create table if not exists public.mth_booking_providers (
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

create table if not exists public.mth_user_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id uuid references public.mth_movies(id) on delete set null,
  movie_title text not null,
  city_id uuid references public.mth_cities(id) on delete set null,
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

create index if not exists mth_user_alerts_user_status_idx
  on public.mth_user_alerts (user_id, status, created_at desc);

create table if not exists public.mth_alert_theatres (
  alert_id uuid not null references public.mth_user_alerts(id) on delete cascade,
  theatre_id uuid not null references public.mth_theatres(id) on delete cascade,
  primary key (alert_id, theatre_id)
);

-- One shared monitoring target can serve many user alert subscriptions.
create table if not exists public.mth_monitoring_targets (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.mth_booking_providers(id) on delete restrict,
  movie_id uuid not null references public.mth_movies(id) on delete cascade,
  theatre_id uuid not null references public.mth_theatres(id) on delete cascade,
  show_date date not null,
  enabled boolean not null default true,
  next_check_at timestamptz,
  last_checked_at timestamptz,
  last_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, movie_id, theatre_id, show_date)
);

create index if not exists mth_monitoring_targets_due_idx
  on public.mth_monitoring_targets (next_check_at)
  where enabled = true;

create table if not exists public.mth_alert_monitoring_targets (
  alert_id uuid not null references public.mth_user_alerts(id) on delete cascade,
  monitoring_target_id uuid not null references public.mth_monitoring_targets(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (alert_id, monitoring_target_id)
);

create table if not exists public.mth_availability_snapshots (
  id uuid primary key default gen_random_uuid(),
  monitoring_target_id uuid not null references public.mth_monitoring_targets(id) on delete cascade,
  checked_at timestamptz not null default now(),
  booking_status text not null,
  payload jsonb not null default '{}'::jsonb,
  source_reference text
);

create index if not exists mth_availability_snapshots_target_checked_idx
  on public.mth_availability_snapshots (monitoring_target_id, checked_at desc);

create table if not exists public.mth_availability_events (
  id uuid primary key default gen_random_uuid(),
  monitoring_target_id uuid not null references public.mth_monitoring_targets(id) on delete cascade,
  event_key text not null unique,
  event_type text not null
    check (event_type in ('booking_opened', 'new_showtime', 'sold_out', 'availability_restored')),
  details jsonb not null default '{}'::jsonb,
  detected_at timestamptz not null default now()
);

create table if not exists public.mth_notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_id uuid references public.mth_user_alerts(id) on delete set null,
  availability_event_id uuid references public.mth_availability_events(id) on delete set null,
  channel text not null check (channel in ('telegram', 'web_push')),
  idempotency_key text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mth_notification_deliveries_user_created_idx
  on public.mth_notification_deliveries (user_id, created_at desc);

-- Row-level security: users can only access their own profile and alerts.
alter table public.mth_profiles enable row level security;
alter table public.mth_user_alerts enable row level security;
alter table public.mth_alert_theatres enable row level security;
alter table public.mth_notification_deliveries enable row level security;

-- Provider catalogue is readable by signed-in users. Writes are reserved for trusted admin tooling.
alter table public.mth_cities enable row level security;
alter table public.mth_movies enable row level security;
alter table public.mth_theatres enable row level security;
alter table public.mth_booking_providers enable row level security;

-- Internal monitoring tables are not exposed to client roles.
alter table public.mth_monitoring_targets enable row level security;
alter table public.mth_alert_monitoring_targets enable row level security;
alter table public.mth_availability_snapshots enable row level security;
alter table public.mth_availability_events enable row level security;

create policy "MovieTickHunt: Users can read their own profile"
  on public.mth_profiles for select to authenticated
  using (auth.uid() = id);
create policy "MovieTickHunt: Users can create their own profile"
  on public.mth_profiles for insert to authenticated
  with check (auth.uid() = id);
create policy "MovieTickHunt: Users can update their own profile"
  on public.mth_profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "MovieTickHunt: Users can manage their own alerts"
  on public.mth_user_alerts for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "MovieTickHunt: Users can view mth_theatres attached to their alerts"
  on public.mth_alert_theatres for select to authenticated
  using (exists (
    select 1 from public.mth_user_alerts a
    where a.id = alert_id and a.user_id = auth.uid()
  ));
create policy "MovieTickHunt: Users can attach mth_theatres to their alerts"
  on public.mth_alert_theatres for insert to authenticated
  with check (exists (
    select 1 from public.mth_user_alerts a
    where a.id = alert_id and a.user_id = auth.uid()
  ));
create policy "MovieTickHunt: Users can detach mth_theatres from their alerts"
  on public.mth_alert_theatres for delete to authenticated
  using (exists (
    select 1 from public.mth_user_alerts a
    where a.id = alert_id and a.user_id = auth.uid()
  ));

create policy "MovieTickHunt: Users can read their notification deliveries"
  on public.mth_notification_deliveries for select to authenticated
  using (auth.uid() = user_id);

create policy "MovieTickHunt: Authenticated users can read enabled mth_cities"
  on public.mth_cities for select to authenticated
  using (is_enabled = true);
create policy "MovieTickHunt: Authenticated users can read published mth_movies"
  on public.mth_movies for select to authenticated
  using (is_published = true);
create policy "MovieTickHunt: Authenticated users can read enabled mth_theatres"
  on public.mth_theatres for select to authenticated
  using (is_enabled = true);
create policy "MovieTickHunt: Authenticated users can read enabled booking providers"
  on public.mth_booking_providers for select to authenticated
  using (is_enabled = true);

-- No client policies are intentionally created for internal monitoring/event tables.
-- Service-role access belongs only in the trusted Node.js worker; never expose its key to browsers.
