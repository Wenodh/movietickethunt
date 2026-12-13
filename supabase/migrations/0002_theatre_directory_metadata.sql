-- Extend the theatre directory for OpenStreetMap imports and human verification.
-- OSM records are source data, not proof that a cinema is currently operating.

alter table public.mth_theatres
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists verification_status text not null default 'needs_review'
    check (verification_status in ('needs_review', 'verified', 'rejected', 'closed')),
  add column if not exists last_verified_at timestamptz;

alter table public.mth_theatres
  add constraint mth_theatres_latitude_range_check
    check (latitude is null or latitude between -90 and 90),
  add constraint mth_theatres_longitude_range_check
    check (longitude is null or longitude between -180 and 180);

create index if not exists mth_theatres_city_verification_idx
  on public.mth_theatres (city_id, verification_status, name);

comment on column public.mth_theatres.verification_status is
  'Human review state. Imported OpenStreetMap records start as needs_review and must not be shown as verified until checked.';
comment on column public.mth_theatres.last_verified_at is
  'Timestamp of the latest human verification of the cinema record.';
