-- Public, read-only access for the cinema directory.
-- This migration is intentionally limited to directory data; booking/provider
-- inventory and user alert tables remain private to trusted server operations.

grant usage on schema public to anon, authenticated;
grant select on public.cities, public.theatres to anon, authenticated;

drop policy if exists "Public can read enabled cities" on public.cities;
create policy "Public can read enabled cities"
  on public.cities for select to anon
  using (is_enabled = true);

drop policy if exists "Public can read listed theatres" on public.theatres;
create policy "Public can read listed theatres"
  on public.theatres for select to anon
  using (
    is_enabled = true
    and verification_status in ('verified', 'needs_review')
  );

-- Existing authenticated policies remain in place. Do not grant anon access
-- to profiles, alerts, provider mappings, monitoring targets or event tables.
