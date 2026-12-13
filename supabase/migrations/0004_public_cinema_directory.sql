-- Public, read-only access for the cinema directory.
-- This migration is intentionally limited to directory data; booking/provider
-- inventory and user alert tables remain private to trusted server operations.

grant usage on schema public to anon, authenticated;

-- Default privileges on this shared project grant new public tables broadly.
-- Explicitly remove Data API access from every internal MovieTickHunt table.
revoke all privileges on table public.mth_profiles from anon, authenticated;
revoke all privileges on table public.mth_movies from anon, authenticated;
revoke all privileges on table public.mth_booking_providers from anon, authenticated;
revoke all privileges on table public.mth_user_alerts from anon, authenticated;
revoke all privileges on table public.mth_alert_theatres from anon, authenticated;
revoke all privileges on table public.mth_monitoring_targets from anon, authenticated;
revoke all privileges on table public.mth_alert_monitoring_targets from anon, authenticated;
revoke all privileges on table public.mth_availability_snapshots from anon, authenticated;
revoke all privileges on table public.mth_availability_events from anon, authenticated;
revoke all privileges on table public.mth_notification_deliveries from anon, authenticated;
revoke all privileges on table public.mth_provider_regions from anon, authenticated;
revoke all privileges on table public.mth_cinema_provider_mappings from anon, authenticated;
revoke all privileges on table public.mth_provider_movie_mappings from anon, authenticated;
revoke all privileges on table public.mth_provider_showtimes from anon, authenticated;
revoke all privileges on table public.mth_booking_status_snapshots from anon, authenticated;
revoke all privileges on table public.mth_booking_status_events from anon, authenticated;

-- The public directory is the only anonymous/authenticated table surface.
grant select on public.mth_cities, public.mth_theatres to anon, authenticated;

drop policy if exists "MovieTickHunt: Public can read enabled mth_cities" on public.mth_cities;
create policy "MovieTickHunt: Public can read enabled mth_cities"
  on public.mth_cities for select to anon
  using (is_enabled = true);

drop policy if exists "MovieTickHunt: Public can read listed mth_theatres" on public.mth_theatres;
create policy "MovieTickHunt: Public can read listed mth_theatres"
  on public.mth_theatres for select to anon
  using (
    is_enabled = true
    and verification_status in ('verified', 'needs_review')
  );

-- Existing authenticated policies remain in place. Do not grant anon access
-- to mth_profiles, alerts, provider mappings, monitoring targets or event tables.
