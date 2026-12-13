import { NextRequest, NextResponse } from "next/server";
import {
  ApiConfigurationError,
  ApiRequestError,
  getGuestSession,
  isSameOriginRequest,
  supabaseAdminRequest,
} from "@/lib/alerts/server";

export const runtime = "nodejs";

type AlertRow = {
  id: string;
  movie_title: string;
  city_id: string | null;
  alert_scope: "city_wide" | "cinema_specific";
  date_mode: "premiere" | "opening_day" | "weekend" | "custom" | "any";
  custom_date: string | null;
  time_preference: "any" | "morning" | "afternoon" | "evening" | "night";
  status: "active" | "paused";
  created_at: string;
};

type CityRow = { id: string; name: string };
type MappingRow = { alert_id: string; theatre_id: string };
type TheatreRow = { id: string; name: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function jsonResponse(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(body, { ...init, headers });
}

function inFilter(values: string[]) {
  return `in.(${values.join(",")})`;
}

function errorResponse(cause: unknown) {
  if (cause instanceof ApiConfigurationError) {
    return jsonResponse({ error: "Cloud watchlists are not configured yet." }, { status: 503 });
  }
  if (cause instanceof ApiRequestError && cause.status === 401) {
    return jsonResponse({ error: "Your watchlist session has expired. Refresh the page to start a new session." }, { status: 401 });
  }
  if (cause instanceof ApiRequestError && cause.status >= 400 && cause.status < 500) {
    return jsonResponse({ error: cause.message }, { status: cause.status });
  }
  console.error("Cloud watchlist API request failed.");
  return jsonResponse({ error: "Could not access your cloud watchlist. Please try again." }, { status: 503 });
}

async function readJsonBody(request: NextRequest): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (raw.length > 8192) throw new ApiRequestError("Request body is too large.", 413);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid object.");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new ApiRequestError("Invalid JSON request body.", 400);
  }
}

async function requireSession(request: NextRequest) {
  const session = await getGuestSession(request);
  if (!session) {
    throw new ApiRequestError("Guest session is missing or expired.", 401);
  }
  return session;
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(request);
    const query = new URLSearchParams({
      select: "id,movie_title,city_id,alert_scope,date_mode,custom_date,time_preference,status,created_at",
      guest_session_id: `eq.${session.id}`,
      status: "in.(active,paused)",
      order: "created_at.desc",
    });
    const rows = await supabaseAdminRequest<AlertRow[]>(`mth_user_alerts?${query.toString()}`);
    if (rows.length === 0) return jsonResponse({ alerts: [] });

    const alertIds = rows.map((row) => row.id);
    const cityIds = [...new Set(rows.map((row) => row.city_id).filter((id): id is string => Boolean(id)))];
    const [cities, mappings] = await Promise.all([
      cityIds.length
        ? supabaseAdminRequest<CityRow[]>(
            `mth_cities?select=id,name&id=${inFilter(cityIds)}`,
          )
        : Promise.resolve([]),
      supabaseAdminRequest<MappingRow[]>(
        `mth_alert_theatres?select=alert_id,theatre_id&alert_id=${inFilter(alertIds)}`,
      ),
    ]);

    const theatreIds = [...new Set(mappings.map((item) => item.theatre_id))];
    const theatres = theatreIds.length
      ? await supabaseAdminRequest<TheatreRow[]>(
          `mth_theatres?select=id,name&id=${inFilter(theatreIds)}`,
        )
      : [];
    const cityNames = new Map(cities.map((item) => [item.id, item.name]));
    const theatreNames = new Map(theatres.map((item) => [item.id, item.name]));
    const alerts = rows.map((row) => {
      const theatreMappings = mappings.filter((item) => item.alert_id === row.id);
      const names = theatreMappings
        .map((item) => theatreNames.get(item.theatre_id))
        .filter((name): name is string => Boolean(name));
      return {
        id: row.id,
        movieTitle: row.movie_title,
        city: (row.city_id && cityNames.get(row.city_id)) || "Unknown city",
        cityId: row.city_id ?? undefined,
        theatre: row.alert_scope === "city_wide" ? "All cinemas" : names.join(", "),
        theatreIds: theatreMappings.map((item) => item.theatre_id),
        scope: row.alert_scope,
        dateMode: row.date_mode,
        ...(row.custom_date ? { customDate: row.custom_date } : {}),
        timePreference: row.time_preference,
        status: row.status === "active" ? "saved" : "paused",
        createdAt: row.created_at,
        cloudSynced: true,
      };
    });

    return jsonResponse({ alerts });
  } catch (cause) {
    return errorResponse(cause);
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const session = await requireSession(request);
    const body = await readJsonBody(request);
    const movieTitle = typeof body.movieTitle === "string" ? body.movieTitle.trim() : "";
    const cityId = typeof body.cityId === "string" ? body.cityId : "";
    const scope = body.scope;
    const theatreIds = body.theatreIds;
    const dateMode = body.dateMode;
    const customDate = body.customDate;
    const timePreference = body.timePreference;

    if (movieTitle.length < 2 || movieTitle.length > 120 || !UUID_PATTERN.test(cityId)) {
      return jsonResponse({ error: "Enter a valid movie title and choose a city." }, { status: 400 });
    }
    if (scope !== "city_wide" && scope !== "cinema_specific") {
      return jsonResponse({ error: "Choose a valid alert scope." }, { status: 400 });
    }
    if (!Array.isArray(theatreIds) || theatreIds.length > 20 || !theatreIds.every((id) => typeof id === "string" && UUID_PATTERN.test(id))) {
      return jsonResponse({ error: "Choose valid cinemas for this alert." }, { status: 400 });
    }
    if (dateMode !== "premiere" && dateMode !== "opening_day" && dateMode !== "weekend" && dateMode !== "custom" && dateMode !== "any") {
      return jsonResponse({ error: "Choose a valid date preference." }, { status: 400 });
    }
    if (timePreference !== "any" && timePreference !== "morning" && timePreference !== "afternoon" && timePreference !== "evening" && timePreference !== "night") {
      return jsonResponse({ error: "Choose a valid showtime preference." }, { status: 400 });
    }
    if (dateMode === "custom" && (typeof customDate !== "string" || !DATE_PATTERN.test(customDate))) {
      return jsonResponse({ error: "Choose a valid custom date." }, { status: 400 });
    }
    if (dateMode !== "custom" && customDate !== undefined && customDate !== null) {
      return jsonResponse({ error: "Custom date is only valid with the custom date preference." }, { status: 400 });
    }

    const alertId = await supabaseAdminRequest<string>("rpc/mth_create_guest_alert", {
      method: "POST",
      body: JSON.stringify({
        p_guest_session_id: session.id,
        p_movie_title: movieTitle,
        p_city_id: cityId,
        p_alert_scope: scope,
        p_theatre_ids: theatreIds,
        p_date_mode: dateMode,
        p_custom_date: dateMode === "custom" ? customDate : null,
        p_time_preference: timePreference,
      }),
    });

    if (typeof alertId !== "string" || !UUID_PATTERN.test(alertId)) {
      throw new ApiRequestError("The database did not return an alert ID.", 502);
    }
    return jsonResponse({ id: alertId }, { status: 201 });
  } catch (cause) {
    if (cause instanceof ApiRequestError && cause.status === 401) return errorResponse(cause);
    if (cause instanceof ApiConfigurationError) return errorResponse(cause);
    if (cause instanceof ApiRequestError && cause.status >= 400 && cause.status < 500) {
      return jsonResponse({ error: cause.message }, { status: cause.status });
    }
    return errorResponse(cause);
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const session = await requireSession(request);
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.id !== "string" || !UUID_PATTERN.test(body.id) || (body.status !== "active" && body.status !== "paused")) {
      return jsonResponse({ error: "Invalid alert update." }, { status: 400 });
    }

    const query = new URLSearchParams({
      id: `eq.${body.id}`,
      guest_session_id: `eq.${session.id}`,
      select: "id",
    });
    const updated = await supabaseAdminRequest<{ id: string }[]>(`mth_user_alerts?${query.toString()}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status: body.status, updated_at: new Date().toISOString() }),
    });
    if (updated.length === 0) return jsonResponse({ error: "Alert not found." }, { status: 404 });
    return jsonResponse({ updated: true });
  } catch (cause) {
    return errorResponse(cause);
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const session = await requireSession(request);
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.id !== "string" || !UUID_PATTERN.test(body.id)) {
      return jsonResponse({ error: "Invalid alert ID." }, { status: 400 });
    }

    const query = new URLSearchParams({
      id: `eq.${body.id}`,
      guest_session_id: `eq.${session.id}`,
      select: "id",
    });
    const deleted = await supabaseAdminRequest<{ id: string }[]>(`mth_user_alerts?${query.toString()}`, {
      method: "DELETE",
      headers: { Prefer: "return=representation" },
    });
    if (deleted.length === 0) return jsonResponse({ error: "Alert not found." }, { status: 404 });
    return jsonResponse({ deleted: true });
  } catch (cause) {
    return errorResponse(cause);
  }
}
