import { getActiveBookingProvider } from "@/lib/providers";
import type { BookingProvider, ProviderResponse } from "@/lib/providers/types";
const headers = { "Cache-Control": "no-store, max-age=0" };
export function providerUnavailableResponse(): Response {
  return Response.json({ error: { code: "BOOKING_PROVIDER_NOT_CONFIGURED", message: "Live booking data is disabled until a provider grants documented access and approval." }, liveDataEnabled: false }, { status: 503, headers });
}
export async function runBookingProviderRequest<T>(operation: (provider: BookingProvider) => Promise<ProviderResponse<T>>): Promise<Response> {
  const provider = getActiveBookingProvider();
  if (!provider) return providerUnavailableResponse();
  try { return Response.json(await operation(provider), { headers }); }
  catch { return Response.json({ error: { code: "BOOKING_PROVIDER_ERROR", message: "The booking provider request failed." } }, { status: 502, headers }); }
}
export function readRequiredQuery(url: URL, key: string, maxLength = 80): string | null {
  const value = url.searchParams.get(key)?.trim();
  return value && value.length <= maxLength ? value : null;
}
