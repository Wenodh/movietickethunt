import { NextResponse } from "next/server";
import { getProviderStatus } from "@/lib/providers";

export function GET() {
  return NextResponse.json({
    providers: getProviderStatus(),
    automatedMonitoringEnabled: false,
    reason: "No booking provider has approved automated access for this application.",
  });
}