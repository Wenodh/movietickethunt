-- Public, read-only access for the cinema directory.
-- This migration is intentionally limited to directory data; booking/provider
-- inventory and user alert tables remain private to trusted server operations.

grant usage on schema public to anon, authenticated;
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
