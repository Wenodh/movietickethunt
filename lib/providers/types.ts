export type ProviderAvailability = "available" | "unavailable" | "unknown";
export type BookingCategory = "MT" | "CT" | "PL" | "SP";
export type BookingStatus = "UNKNOWN" | "NOT_DETECTED" | "DETECTED" | "VERIFIED_OPEN" | "STALE";
export type ProviderResponse<T> = { data: T; observedAt: string; providerId: string };
export type ProviderRegion = { code: string; name: string };
export type ProviderCinema = { venueCode: string; name: string; address?: string; cityCode: string };
export type ProviderOpenBooking = { eventCode: string; title: string; language?: string; releaseDate?: string; bookingUrl?: string };
export type ProviderShowtime = { sessionId: string; venueCode: string; eventCode: string; startsAt?: string; bookingUrl?: string; availability: ProviderAvailability };
export type ProviderSeatInfo = { sessionId: string; venueCode: string; summary?: string };
export type ShowtimeRequest = { regionCode: string; venueCode: string; eventCode: string; date: string };
export interface BookingProvider {
  readonly id: string;
  readonly displayName: string;
  readonly access: "not-configured" | "approved";
  getRegions(): Promise<ProviderResponse<ProviderRegion[]>>;
  getCinemas(regionCode: string): Promise<ProviderResponse<ProviderCinema[]>>;
  getOpenBookings(regionCode: string, category: BookingCategory): Promise<ProviderResponse<ProviderOpenBooking[]>>;
  getShowtimes(input: ShowtimeRequest): Promise<ProviderResponse<ProviderShowtime[]>>;
  getSeatInfo(venueCode: string, sessionId: string): Promise<ProviderResponse<ProviderSeatInfo>>;
}
