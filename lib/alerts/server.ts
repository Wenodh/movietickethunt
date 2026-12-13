import "server-only";

import { createHash, createHmac, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";

export const GUEST_COOKIE = "mth_guest";
export const GUEST_SESSION_SECONDS = 60 * 60 * 24 * 30;

type SupabaseConfig = { restUrl: string; serviceKey: string };
export type GuestSession = { id: string; expires_at: string };

export class ApiConfigurationError extends Error {}
export class ApiRequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

function getConfig(): SupabaseConfig {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rawUrl || !serviceKey) {
    throw new ApiConfigurationError("Cloud watchlists are not configured on the server.");
  }

  const url = new URL(rawUrl);
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new ApiConfigurationError("Invalid Supabase server configuration.");
  }

  return { restUrl: new URL("/rest/v1/", url).toString(), serviceKey };
}

export async function supabaseAdminRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const config = getConfig();
  const url = new URL(path, config.restUrl);
  const headers = new Headers(init.headers);
  headers.set("apikey", config.serviceKey);
  headers.set("Authorization", `Bearer ${config.serviceKey}`);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");

  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(8000),
  });
  const body = await response.text();
  let parsed: unknown = null;
  if (body) {
    try { parsed = JSON.parse(body); }
    catch { parsed = null; }
  }

  if (!response.ok) {
    const message = parsed && typeof parsed === "object" && "message" in parsed
      ? String((parsed as { message: unknown }).message)
      : "The database request failed.";
    throw new ApiRequestError(message, response.status);
  }

  return parsed as T;
}

export function hashGuestToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new ApiConfigurationError("Cloud watchlists are not configured on the server.");
  return createHmac("sha256", secret).update(ip).digest("hex");
}

export function isSameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export async function getGuestSession(request: NextRequest): Promise<GuestSession | null> {
  const token = request.cookies.get(GUEST_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;

  const tokenHash = hashGuestToken(token);
  const now = new Date().toISOString();
  const query = new URLSearchParams({
    select: "id,expires_at",
    token_hash: `eq.${tokenHash}`,
    expires_at: `gt.${now}`,
    revoked_at: "is.null",
    limit: "1",
  });
  const rows = await supabaseAdminRequest<GuestSession[]>(
    `mth_guest_sessions?${query.toString()}`,
  );
  const session = rows[0] ?? null;

  if (session) {
    await supabaseAdminRequest<unknown>(
      `mth_guest_sessions?id=eq.${session.id}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ last_seen_at: now }),
      },
    );
  }

  return session;
}

export async function createGuestSession(request: NextRequest): Promise<{
  id: string;
  token: string;
}> {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashGuestToken(token);
  const ipHash = hashClientIp(request);
  const sessionId = await supabaseAdminRequest<string>(
    "rpc/mth_create_guest_session",
    {
      method: "POST",
      body: JSON.stringify({ p_token_hash: tokenHash, p_ip_hash: ipHash }),
    },
  );

  if (typeof sessionId !== "string" || !/^[0-9a-f-]{36}$/i.test(sessionId)) {
    throw new ApiRequestError("Could not create a guest session.", 502);
  }

  return { id: sessionId, token };
}
