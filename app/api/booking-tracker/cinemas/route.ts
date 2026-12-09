import { readRequiredQuery, runBookingProviderRequest } from "@/lib/booking/http";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const regionCode = readRequiredQuery(new URL(request.url), "regionCode", 40);
  if (!regionCode) return Response.json({ error: { code: "INVALID_REGION", message: "A valid regionCode is required." } }, { status: 400 });
  return runBookingProviderRequest((provider) => provider.getCinemas(regionCode));
}
