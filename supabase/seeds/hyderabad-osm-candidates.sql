-- Hyderabad cinema candidates sourced from Mapcarta pages that identify each
-- feature as an OpenStreetMap amenity=cinema node.
-- OSM attribution: © OpenStreetMap contributors.
-- Licence: Open Database License (ODbL).
-- This is an initial, non-exhaustive candidate list, not a complete Overpass extract.
-- Every row starts as needs_review. Confirm each object and operating status before
-- marking it verified. No cinema booking/showtime data is implied.
--
-- Source references for this candidate list:
-- https://mapcarta.com/N10789496134
-- https://mapcarta.com/N10789422583
-- https://mapcarta.com/N582824405
-- https://mapcarta.com/N582824598
-- https://mapcarta.com/N3249112574
-- https://mapcarta.com/N7243983823
-- https://mapcarta.com/N6771713703
-- https://mapcarta.com/N10789443671
-- https://mapcarta.com/N2742570656
-- https://mapcarta.com/N11358156626
-- https://mapcarta.com/W116015021
-- https://mapcarta.com/N677300639
-- https://mapcarta.com/N10789488362
-- https://mapcarta.com/W357093875
-- https://mapcarta.com/N890312487
-- https://mapcarta.com/W357101987
-- https://mapcarta.com/W357102420

with city as (
  select id from public.mth_cities where slug = 'hyderabad'
),
candidates(name, chain_name, address, source_id, latitude, longitude) as (
  values
    ('Prasads Multiplex', null, 'Khairatabad, Hyderabad, Telangana', 'node/10789496134', 17.41270::double precision, 78.46575::double precision),
    ('AAA Cinemas', 'Asian', 'Ameerpet, Hyderabad, Telangana', 'node/10789422583', 17.43719, 78.44870),
    ('Prashanth Theatre', null, 'Secunderabad, Hyderabad, Telangana', 'node/582824405', 17.43957, 78.49854),
    ('Manju Cinema', null, 'Secunderabad, Hyderabad, Telangana', 'node/582824598', 17.44047, 78.49357),
    ('Shaam Theatre', null, 'Khairatabad, Hyderabad, Telangana', 'node/3249112574', 17.40744, 78.46306),
    ('Galaxy Theatre', null, 'Old Bombay Highway, Shaikpet, Hyderabad, Telangana 500008', 'node/7243983823', 17.40363, 78.40981),
    ('AMB Cinemas', 'AMB Cinemas', 'Sarath City Capital Mall, Kondapur, Hyderabad, Telangana', 'node/6771713703', 17.45732, 78.36348),
    ('Gokul Theatre', null, 'Main Road, Erragadda, Hyderabad, Telangana 500018', 'node/10789443671', 17.45364, 78.43457),
    ('Ranga Theatre', null, 'Bachupally, Medchal Malkajgiri, Telangana', 'node/2742570656', 17.51210, 78.44819),
    ('PVR Nexus Mall', 'PVR', 'Nexus Hyderabad Mall, KPHB 9th Phase Road, Hyderabad, Telangana 500072', 'node/11358156626', 17.48441, 78.38896),
    ('Regal Theatre', null, 'Khairatabad, Hyderabad, Telangana', 'way/116015021', 17.40730, 78.46262),
    ('Deepak Theatre', null, 'Himayatnagar, Hyderabad, Telangana', 'node/677300639', 17.39808, 78.49258),
    ('PVR Next Premia', 'PVR', 'Irrum Manzil Road, Ameerpet, Hyderabad, Telangana', 'node/10789488362', 17.42080, 78.45542),
    ('Suresh Theatre', null, 'Musheerabad, Hyderabad, Telangana', 'way/357093875', 17.42693, 78.51612),
    ('INOX Cinema', null, 'Shaikpet, Hyderabad, Telangana', 'node/890312487', 17.4188, 78.4484),
    ('Sudarshan 35mm', null, 'Jawahar Nagar, Hyderabad, Telangana 500020', 'way/357101987', 17.40652, 78.49502),
    ('Devi 70mm', null, 'Himayatnagar, Hyderabad, Telangana', 'way/357102420', 17.40621, 78.49499)
)
insert into public.mth_theatres (
  city_id, name, chain_name, address, source_name, source_id, source_url,
  latitude, longitude, verification_status, is_enabled
)
select
  city.id, c.name, c.chain_name, c.address, 'OpenStreetMap', c.source_id,
  'https://www.openstreetmap.org/' || c.source_id,
  c.latitude, c.longitude, 'needs_review', true
from city cross join candidates c
on conflict (source_name, source_id) do nothing;
