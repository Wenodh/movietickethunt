import type { BookingProvider } from "./types";

// Empty until written provider permission covers automation, storage and consumer alerts.
const providers: BookingProvider[] = [];
export function getActiveBookingProvider(): BookingProvider | null {
  return providers.find((provider) => provider.access === "approved") ?? null;
}
export function getProviderStatus() {
  return providers.map(({ id, displayName, access }) => ({ id, displayName, access }));
}
