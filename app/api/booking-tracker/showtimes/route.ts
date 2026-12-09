import { readRequiredQuery, runBookingProviderRequest } from "@/lib/booking/http";
import { parseProviderDate } from "@/lib/booking/normalization";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const url = new URL(request.url);
  const regionCode = readRequiredQuery(url, "regionCode", 40);
  const venueCode = readRequiredQuery(url, "venueCode", 80);
  const eventCode = readRequiredQuery(url, "eventCode", 80);
  const date = readRequiredQuery(url, "date", 8);
  const isoDate = date ? parseProviderDate(date) : null;
  if (!regionCode || !venueCode || !eventCode || !isoDate) return Response.json({ error: { code: "INVALID_QUERY", message: "Provide regionCode, venueCode, eventCode and a real YYYYMMDD date." } }, { status: 400 });
  return runBookingProviderRequest((provider) => provider.getShowtimes({ regionCode, venueCode, eventCode, date: isoDate }));
}
