export type ProviderAvailability = "available" | "unavailable" | "unknown";

export type BookingCheckRequest = {
  movieTitle: string;
  city: string;
  theatre?: string;
  targetDate?: string;
};

export type BookingCheckResult = {
  provider: string;
  availability: ProviderAvailability;
  checkedAt: string;
  bookingUrl?: string;
  message: string;
};

/**
 * Implement this interface only for providers with documented, authorized
 * access for automated consumer alerts. Do not add reverse-engineered
 * endpoints or personal-account automation.
 */
export interface BookingProvider {
  readonly id: string;
  readonly displayName: string;
  readonly access: "not-configured" | "approved";
  checkAvailability(request: BookingCheckRequest): Promise<BookingCheckResult>;
}