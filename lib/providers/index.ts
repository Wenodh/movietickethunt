import type { BookingProvider } from "./types";

// Intentionally empty until a provider grants documented permission and
// free access for this product's automated monitoring use case.
export const bookingProviders: BookingProvider[] = [];

export function getProviderStatus() {
  return bookingProviders.map(({ id, displayName, access }) => ({
    id,
    displayName,
    access,
  }));
}