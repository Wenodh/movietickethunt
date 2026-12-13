-- Tighten access for MovieTickHunt tables in the shared Wenodh-Academy project.
-- The project's existing default privileges grant broad table access, so revoke it
-- explicitly for all internal MovieTickHunt tables. Academy tables are untouched.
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

-- Only the public cinema directory is readable through the Data API.
grant usage on schema public to anon, authenticated;
grant select on public.mth_cities, public.mth_theatres to anon, authenticated;

-- RLS remains enabled; the directory policies limit visible rows.
