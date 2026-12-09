import { getActiveBookingProvider, getProviderStatus } from "@/lib/providers";
export const dynamic = "force-dynamic";
export function GET() {
  const provider = getActiveBookingProvider();
  return Response.json({
    liveDataEnabled: Boolean(provider),
    provider: provider ? { id: provider.id, name: provider.displayName, access: provider.access } : null,
    registeredProviders: getProviderStatus(),
    supportedOperations: ["regions", "cinemas", "open-bookings", "showtimes", "seat-info"],
    productionPollingEnabled: false,
    message: provider ? "Approved provider registered; scheduled monitoring remains separately gated." : "No approved booking provider is configured."
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
