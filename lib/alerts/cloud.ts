import type { SupabaseClient } from "@supabase/supabase-js";
import type { AlertDateMode, AlertTimePreference, UserAlert } from "@/types";

export type AlertCity = { id: string; name: string; slug: string };
export type AlertTheatre = { id: string; name: string; verification_status: "verified" | "needs_review" };

type AlertRow = {
  id: string;
  movie_title: string;
  city_id: string | null;
  alert_scope: "city_wide" | "cinema_specific";
  date_mode: AlertDateMode;
  custom_date: string | null;
  time_preference: AlertTimePreference;
  status: "active" | "paused" | "completed" | "cancelled";
  created_at: string;
};

export async function loadAlertCities(client: SupabaseClient): Promise<AlertCity[]> {
  const { data, error } = await client
    .from("mth_cities")
    .select("id,name,slug")
    .eq("is_enabled", true)
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as AlertCity[];
}

export async function loadAlertTheatres(
  client: SupabaseClient,
  cityId: string,
): Promise<AlertTheatre[]> {
  const { data, error } = await client
    .from("mth_theatres")
    .select("id,name,verification_status")
    .eq("city_id", cityId)
    .eq("is_enabled", true)
    .in("verification_status", ["verified", "needs_review"])
    .order("name", { ascending: true });

  if (error) throw error;
  return (data ?? []) as AlertTheatre[];
}

export async function loadCloudAlerts(client: SupabaseClient): Promise<UserAlert[]> {
  const { data, error } = await client
    .from("mth_user_alerts")
    .select("id,movie_title,city_id,alert_scope,date_mode,custom_date,time_preference,status,created_at")
    .in("status", ["active", "paused"])
    .order("created_at", { ascending: false });

  if (error) throw error;
  const rows = (data ?? []) as AlertRow[];
  if (rows.length === 0) return [];

  const cityIds = [...new Set(rows.map((row) => row.city_id).filter((id): id is string => Boolean(id)))];
  const alertIds = rows.map((row) => row.id);

  const [cityResult, mappingResult] = await Promise.all([
    cityIds.length
      ? client.from("mth_cities").select("id,name").in("id", cityIds)
      : Promise.resolve({ data: [], error: null }),
    client.from("mth_alert_theatres").select("alert_id,theatre_id").in("alert_id", alertIds),
  ]);

  if (cityResult.error) throw cityResult.error;
  if (mappingResult.error) throw mappingResult.error;

  const cityNames = new Map((cityResult.data ?? []).map((city) => [city.id, city.name]));
  const mappings = (mappingResult.data ?? []) as { alert_id: string; theatre_id: string }[];
  const theatreIds = [...new Set(mappings.map((item) => item.theatre_id))];
  const theatreResult = theatreIds.length
    ? await client.from("mth_theatres").select("id,name").in("id", theatreIds)
    : { data: [], error: null };

  if (theatreResult.error) throw theatreResult.error;

  const theatreNames = new Map((theatreResult.data ?? []).map((theatre) => [theatre.id, theatre.name]));
  const theatresByAlert = new Map<string, string[]>();
  for (const mapping of mappings) {
    const name = theatreNames.get(mapping.theatre_id);
    if (name) theatresByAlert.set(mapping.alert_id, [...(theatresByAlert.get(mapping.alert_id) ?? []), name]);
  }

  return rows
    .filter((row) => row.status === "active" || row.status === "paused")
    .map((row) => {
      const theatreIdsForAlert = mappings
        .filter((item) => item.alert_id === row.id)
        .map((item) => item.theatre_id);
      const names = theatresByAlert.get(row.id) ?? [];
      return {
        id: row.id,
        movieTitle: row.movie_title,
        city: (row.city_id && cityNames.get(row.city_id)) || "Unknown city",
        cityId: row.city_id ?? undefined,
        theatre: row.alert_scope === "city_wide" ? "All cinemas" : names.join(", "),
        theatreIds: theatreIdsForAlert,
        scope: row.alert_scope,
        dateMode: row.date_mode,
        ...(row.custom_date ? { customDate: row.custom_date } : {}),
        timePreference: row.time_preference,
        status: row.status === "active" ? "saved" : "paused",
        createdAt: row.created_at,
        cloudSynced: true,
      } satisfies UserAlert;
    });
}

export async function createCloudAlert(
  client: SupabaseClient,
  input: {
    movieTitle: string;
    cityId: string;
    scope: "city_wide" | "cinema_specific";
    theatreIds: string[];
    dateMode: AlertDateMode;
    customDate?: string;
    timePreference: AlertTimePreference;
  },
): Promise<string> {
  const { data, error } = await client.rpc("mth_create_user_alert", {
    p_movie_title: input.movieTitle,
    p_city_id: input.cityId,
    p_alert_scope: input.scope,
    p_theatre_ids: input.theatreIds,
    p_date_mode: input.dateMode,
    p_custom_date: input.customDate ?? null,
    p_time_preference: input.timePreference,
  });

  if (error) throw error;
  if (typeof data !== "string") throw new Error("The database did not return an alert ID.");
  return data;
}

export async function updateCloudAlertStatus(
  client: SupabaseClient,
  id: string,
  status: "active" | "paused",
): Promise<void> {
  const { error } = await client
    .from("mth_user_alerts")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw error;
}

export async function deleteCloudAlert(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.from("mth_user_alerts").delete().eq("id", id);
  if (error) throw error;
}
