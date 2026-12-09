import { readRequiredQuery, runBookingProviderRequest } from "@/lib/booking/http";
import type { BookingCategory } from "@/lib/providers/types";
export const dynamic = "force-dynamic";
const categories: BookingCategory[] = ["MT", "CT", "PL", "SP"];
export function GET(request: Request) {
  const url = new URL(request.url);
  const regionCode = readRequiredQuery(url, "regionCode", 40);
  const category = (url.searchParams.get("type") ?? "MT").toUpperCase() as BookingCategory;
  if (!regionCode || !categories.includes(category)) return Response.json({ error: { code: "INVALID_QUERY", message: "Provide regionCode and type MT, CT, PL or SP." } }, { status: 400 });
  return runBookingProviderRequest((provider) => provider.getOpenBookings(regionCode, category));
}
