import { readRequiredQuery, runBookingProviderRequest } from "@/lib/booking/http";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const url = new URL(request.url);
  const venueCode = readRequiredQuery(url, "venueCode", 80);
  const sessionId = readRequiredQuery(url, "sessionId", 100);
  if (!venueCode || !sessionId) return Response.json({ error: { code: "INVALID_QUERY", message: "Provide venueCode and sessionId." } }, { status: 400 });
  return runBookingProviderRequest((provider) => provider.getSeatInfo(venueCode, sessionId));
}
