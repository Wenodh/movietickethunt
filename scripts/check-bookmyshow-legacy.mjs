#!/usr/bin/env node
/**
 * One-shot compatibility probe for the historical BookMyShow endpoints.
 *
 * This is a developer diagnostic only. It is deliberately not imported by
 * application routes, scheduled jobs, or production code.
 */
const BASE_URL = "https://in.bookmyshow.com/serv/getData";
const TIMEOUT_MS = 8_000;

function usage() {
  console.log(`Usage:
  npm run bookmyshow:check -- regions
  npm run bookmyshow:check -- cinemas --region-code=HYD --region-name=Hyderabad
  npm run bookmyshow:check -- open-movies --region-code=HYD --region-name=Hyderabad
  npm run bookmyshow:check -- showtimes --region-code=HYD --region-name=Hyderabad --venue-code=VENUE --event-code=EVENT --date=YYYY-MM-DD
  npm run bookmyshow:check -- seat-info --region-code=HYD --region-name=Hyderabad --venue-code=VENUE --session-id=SESSION

This checks one endpoint once. It does not poll, persist, or send alerts.`);
}

function parseArgs(args) {
  const [command, ...flags] = args;
  const options = {};
  for (const flag of flags) {
    const match = flag.match(/^--([a-z-]+)=(.*)$/);
    if (!match) throw new Error(`Invalid option: ${flag}`);
    options[match[1]] = match[2];
  }
  return { command, options };
}

function required(options, key) {
  const value = options[key]?.trim();
  if (!value) throw new Error(`Missing required option --${key}=...`);
  return value;
}

async function request(params, region) {
  const url = new URL(BASE_URL);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, value);
  }

  const headers = {
    Accept: "application/json, text/plain, */*",
    "User-Agent": "MovieTickHunt-ManualCompatibilityCheck/1.0",
  };
  if (region) {
    // Historical documentation describes this cookie format. It is unverified.
    headers.Cookie = `Rgn=Code=${region.code}|text=${region.name}`;
  }

  const response = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
    redirect: "manual",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}; content-type=${contentType || "unknown"}`);
  }
  if (response.status >= 300 && response.status < 400) {
    throw new Error(`Unexpected redirect (HTTP ${response.status}); endpoint behavior may have changed.`);
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new Error(`Expected JSON but received ${contentType || "an unknown content type"}.`);
  }
}

function summarize(value) {
  if (Array.isArray(value)) {
    const first = value[0];
    return {
      shape: "array",
      itemCount: value.length,
      itemShape: first && typeof first === "object" ? Object.keys(first).slice(0, 20) : typeof first,
    };
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    return {
      shape: "object",
      topLevelKeys: entries.slice(0, 30).map(([key]) => key),
      valueTypes: Object.fromEntries(entries.slice(0, 12).map(([key, item]) => [
        key,
        Array.isArray(item) ? "array" : item === null ? "null" : typeof item,
      ])),
    };
  }
  return { shape: typeof value };
}

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));
  if (!command || command === "help" || command === "--help") return usage();

  let params;
  let region;
  if (command === "regions") {
    params = { cmd: "GETREGIONS" };
  } else {
    region = {
      code: required(options, "region-code"),
      name: required(options, "region-name"),
    };
    if (command === "cinemas") {
      params = { cmd: "GETPREFERREDCINEMAS" };
    } else if (command === "open-movies") {
      params = { cmd: "QUICKBOOK", type: "MT" };
    } else if (command === "showtimes") {
      const date = required(options, "date");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Error("Use a valid --date=YYYY-MM-DD.");
      params = {
        cmd: "GETSHOWTIMESBYEVENTANDVENUE",
        f: "json",
        dc: date.replaceAll("-", ""),
        vc: required(options, "venue-code"),
        ec: required(options, "event-code"),
      };
    } else if (command === "seat-info") {
      params = { cmd: "GETSHOWINFO", vid: required(options, "venue-code"), ssid: required(options, "session-id") };
    } else {
      usage();
      throw new Error(`Unknown command: ${command}`);
    }
  }

  console.log(`Checking historical BookMyShow endpoint: ${command}`);
  const result = await request(params, region);
  console.log(JSON.stringify(summarize(result), null, 2));
  console.log("\nCompatibility only: a successful response is not evidence of API support or permission to integrate.");
}

main().catch((error) => {
  console.error(`BookMyShow compatibility check failed: ${error.message}`);
  process.exitCode = 1;
});
