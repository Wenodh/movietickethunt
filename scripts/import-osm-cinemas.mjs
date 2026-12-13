#!/usr/bin/env node
/**
 * Import cinema POIs from OpenStreetMap into a reviewable SQL seed.
 *
 * Usage:
 *   npm run cinemas:import -- --city Hyderabad --state Telangana --bbox 17.20,78.20,17.60,78.70
 *
 * This is an occasional, bounded maintainer workflow. It never writes to the
 * production database and never runs as part of a visitor request.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_CINEMAS = 5_000;
const ALLOWED_OVERPASS_HOSTS = new Set([
  "overpass-api.de",
  "overpass.kumi.systems",
  "overpass.private.coffee",
]);

function readArg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function requiredArg(name) {
  const value = readArg(name);
  if (!value || value.startsWith("--")) {
    throw new Error(`Missing required argument --${name}`);
  }
  return value.trim();
}

function sql(value) {
  return value == null ? "null" : `'${String(value).replaceAll("'", "''")}'`;
}

function safeComment(value) {
  return String(value).replace(/[\\r\\n\\t]+/g, " ").replace(/--/g, "—").slice(0, 160);
}

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const city = requiredArg("city");
const state = requiredArg("state");
if (city.length > 100 || state.length > 100) {
  throw new Error("--city and --state must be 100 characters or fewer");
}
const citySlug = slugify(city);
if (!citySlug) throw new Error("--city must contain at least one ASCII letter or digit");

const bboxParts = requiredArg("bbox").split(",").map(Number);
if (bboxParts.length !== 4 || bboxParts.some((value) => !Number.isFinite(value))) {
  throw new Error("--bbox must be south,west,north,east (decimal degrees)");
}
const [south, west, north, east] = bboxParts;
if (south < -90 || north > 90 || west < -180 || east > 180 || south >= north || west >= east) {
  throw new Error("Invalid bounding box coordinates");
}
if (north - south > 1.5 || east - west > 1.5) {
  throw new Error("Bounding box is too large; use a city-sized area (maximum 1.5° per side)");
}

const endpoint = process.env.OVERPASS_URL || "https://overpass.kumi.systems/api/interpreter";
let endpointUrl;
try {
  endpointUrl = new URL(endpoint);
} catch {
  throw new Error("OVERPASS_URL must be a valid HTTPS Overpass endpoint");
}
if (
  endpointUrl.protocol !== "https:" ||
  !ALLOWED_OVERPASS_HOSTS.has(endpointUrl.hostname) ||
  endpointUrl.username ||
  endpointUrl.password
) {
  throw new Error(`OVERPASS_URL must use HTTPS and a documented public Overpass host: ${[...ALLOWED_OVERPASS_HOSTS].join(", ")}`);
}

const query = `[out:json][timeout:45];
(
  nwr["amenity"="cinema"](${south},${west},${north},${east});
  nwr["building"="cinema"](${south},${west},${north},${east});
);
out center tags;`;
const response = await fetch(endpointUrl, {
  method: "POST",
  headers: {
    "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
    "user-agent": "MovieTickHunt/0.1 (maintainer-run OSM cinema directory import)",
    accept: "application/json",
  },
  body: new URLSearchParams({ data: query }),
  signal: AbortSignal.timeout(60_000),
});
if (!response.ok) {
  throw new Error(`Overpass returned HTTP ${response.status}. Retry later; do not increase request frequency.`);
}
const declaredLength = Number(response.headers.get("content-length"));
if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
  throw new Error(`Overpass response exceeds the ${MAX_RESPONSE_BYTES / 1024 / 1024} MB safety limit`);
}
const responseText = await response.text();
if (Buffer.byteLength(responseText, "utf8") > MAX_RESPONSE_BYTES) {
  throw new Error(`Overpass response exceeds the ${MAX_RESPONSE_BYTES / 1024 / 1024} MB safety limit`);
}

let payload;
try {
  payload = JSON.parse(responseText);
} catch {
  throw new Error("Overpass returned invalid JSON; no SQL seed was written");
}
if (!Array.isArray(payload.elements)) {
  throw new Error("Unexpected Overpass response: elements array is missing");
}
if (payload.elements.length > MAX_CINEMAS * 3) {
  throw new Error(`Overpass returned too many elements; limit is ${MAX_CINEMAS * 3}`);
}

const seen = new Set();
const cinemas = payload.elements.flatMap((element) => {
  const tags = element.tags || {};
  const name = tags.name || tags["name:en"];
  if (!name || !String(name).trim()) return [];
  const sourceId = `${element.type}/${element.id}`;
  if (!/^(node|way|relation)\/\d+$/.test(sourceId) || seen.has(sourceId)) return [];
  seen.add(sourceId);

  const latitude = element.lat ?? element.center?.lat;
  const longitude = element.lon ?? element.center?.lon;
  const hasCoordinates =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 &&
    longitude >= -180 && longitude <= 180;
  const addressParts = [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:suburb"],
    tags["addr:city"],
    tags["addr:postcode"],
  ].filter(Boolean);
  return [{
    name: String(name).trim().slice(0, 200),
    chain: tags.brand || tags.operator || null,
    address: (addressParts.join(", ") || tags["addr:full"] || null)?.slice(0, 500) ?? null,
    latitude: hasCoordinates ? latitude : null,
    longitude: hasCoordinates ? longitude : null,
    sourceId,
    sourceUrl: `https://www.openstreetmap.org/${sourceId}`,
  }];
}).sort((a, b) => a.name.localeCompare(b.name));

if (cinemas.length > MAX_CINEMAS) {
  throw new Error(`Found more than ${MAX_CINEMAS} named cinemas; narrow the bounding box`);
}

const values = cinemas.map((cinema) => `(
  ${sql(cinema.name)},
  ${sql(cinema.chain)},
  ${sql(cinema.address)},
  ${sql(cinema.sourceId)},
  ${sql(cinema.sourceUrl)},
  ${cinema.latitude ?? "null"},
  ${cinema.longitude ?? "null"},
  'needs_review'
)`).join(",\n");

const output = `-- Generated by MovieTickHunt OpenStreetMap cinema importer.
-- Source: © OpenStreetMap contributors (https://www.openstreetmap.org/copyright)
-- Licence: Open Database License (ODbL). Review attribution/share-alike obligations.
-- City: ${safeComment(city)}, ${safeComment(state)}
-- Bounding box: ${south},${west},${north},${east}
-- Retrieved: ${new Date().toISOString()}
-- Records: ${cinemas.length}
-- Review names, duplicates, chain labels and addresses before applying.

begin;

with city as (
  insert into public.mth_cities (name, state_name, country_code, slug, is_enabled)
  values (${sql(city)}, ${sql(state)}, 'IN', ${sql(citySlug)}, true)
  on conflict (slug) do update
    set name = excluded.name, state_name = excluded.state_name
  returning id
)
${cinemas.length ? `insert into public.mth_theatres (
  city_id, name, chain_name, address, source_name, source_id, source_url,
  latitude, longitude, verification_status
)
select
  city.id, imported.name, imported.chain_name, imported.address,
  'OpenStreetMap', imported.source_id, imported.source_url,
  imported.latitude, imported.longitude, imported.verification_status
from city
cross join (values
${values}
) as imported(name, chain_name, address, source_id, source_url, latitude, longitude, verification_status)
on conflict (source_name, source_id) do update set
  city_id = excluded.city_id,
  name = excluded.name,
  chain_name = excluded.chain_name,
  address = excluded.address,
  source_url = excluded.source_url,
  latitude = excluded.latitude,
  longitude = excluded.longitude;
-- Preserve verification_status and last_verified_at on re-import. A data refresh
-- must never silently downgrade a human-verified cinema to needs_review.
` : "select id from city; -- No named cinema records were returned; no theatre rows inserted.\n"}
commit;
`;

const outputDir = path.join(process.cwd(), "supabase", "seeds");
await mkdir(outputDir, { recursive: true });
const outputPath = path.join(outputDir, `cinemas-${citySlug}-osm.sql`);
await writeFile(outputPath, output, "utf8");
console.log(`Found ${cinemas.length} named cinema records.`);
console.log(`Review and apply: ${path.relative(process.cwd(), outputPath)}`);
console.log("All new records are marked needs_review; existing verification is preserved on re-import.");
console.log("No production database was modified.");
