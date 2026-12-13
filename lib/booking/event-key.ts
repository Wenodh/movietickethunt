import { createHash } from "node:crypto";
import type { BookingEventType } from "./status-machine.ts";

export function createBookingEventKey(input: {
  providerId: string;
  regionCode: string;
  eventCode: string;
  venueCode?: string;
  sessionIds?: string[];
  type: BookingEventType;
}): string {
  const sessions = input.type === "new_showtime"
    ? [...new Set(input.sessionIds ?? [])].map((id) => id.trim()).filter(Boolean).sort()
    : [];

  // JSON tuple encoding avoids delimiter collisions between provider-controlled identifiers.
  // A booking-open event is one event per movie/region/venue, not one per session payload.
  const value = JSON.stringify([
    input.providerId.trim(),
    input.regionCode.trim(),
    input.eventCode.trim(),
    input.venueCode?.trim() || "*",
    input.type,
    sessions,
  ]);

  return createHash("sha256").update(value).digest("hex");
}
