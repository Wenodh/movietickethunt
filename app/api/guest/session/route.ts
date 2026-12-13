import { NextRequest, NextResponse } from "next/server";
import {
  ApiConfigurationError,
  ApiRequestError,
  createGuestSession,
  getGuestSession,
  GUEST_COOKIE,
  GUEST_SESSION_SECONDS,
  isSameOriginRequest,
} from "@/lib/alerts/server";

export const runtime = "nodejs";

function jsonResponse(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(body, { ...init, headers });
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return jsonResponse({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const existing = await getGuestSession(request);
    if (existing) return jsonResponse({ ready: true, expiresAt: existing.expires_at });

    const session = await createGuestSession(request);
    const response = jsonResponse({ ready: true });
    response.cookies.set({
      name: GUEST_COOKIE,
      value: session.token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: GUEST_SESSION_SECONDS,
    });
    return response;
  } catch (cause) {
    if (cause instanceof ApiConfigurationError) {
      return jsonResponse({ error: "Cloud watchlists are not configured yet." }, { status: 503 });
    }
    if (cause instanceof ApiRequestError && cause.message.includes("GUEST_SESSION_RATE_LIMITED")) {
      return jsonResponse({ error: "Too many new sessions from this network. Try again later." }, { status: 429 });
    }
    console.error("Guest session initialization failed.");
    return jsonResponse({ error: "Could not initialize a private watchlist session." }, { status: 503 });
  }
}
