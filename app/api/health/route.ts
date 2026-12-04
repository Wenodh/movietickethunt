import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    application: "MovieTickHunt",
    mode: "demo",
    integrations: {
      database: "not-configured",
      bookingProviders: "not-configured",
      notifications: "not-configured",
    },
    timestamp: new Date().toISOString(),
  });
}
