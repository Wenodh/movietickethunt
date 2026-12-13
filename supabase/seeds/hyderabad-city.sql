-- Initial MovieTickHunt city seed.
-- Safe to re-run. Does not touch any Wenodh Academy tables.
-- Cinema records are imported separately from reviewed OpenStreetMap data.

insert into public.mth_cities (name, state_name, country_code, slug, is_enabled)
values ('Hyderabad', 'Telangana', 'IN', 'hyderabad', true)
on conflict (slug) do update
set name = excluded.name,
    state_name = excluded.state_name,
    country_code = excluded.country_code,
    is_enabled = excluded.is_enabled;
