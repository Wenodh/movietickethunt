import type { BookingStatus } from "@/lib/providers/types";
export type BookingObservation = { status: BookingStatus; observedAt: string; sessionIds?: string[] };
export type BookingEventType = "booking_opened" | "new_showtime";
export type BookingTransition = { type: BookingEventType; detectedAt: string; sessionIds: string[] };

// The first observation is a baseline. UNKNOWN/STALE never create events.
export function detectBookingTransition(previous: BookingObservation | null, current: BookingObservation): BookingTransition | null {
  if (current.status !== "VERIFIED_OPEN" || !previous) return null;
  if (previous.status === "UNKNOWN" || previous.status === "STALE") return null;

  // Ignore replayed or out-of-order observations; they must never trigger alerts.
  const previousTime = Date.parse(previous.observedAt);
  const currentTime = Date.parse(current.observedAt);
  if (!Number.isFinite(previousTime) || !Number.isFinite(currentTime) || currentTime <= previousTime) return null;
  const sessions = [...new Set(current.sessionIds ?? [])].sort();
  const oldSessions = new Set(previous.sessionIds ?? []);
  if (previous.status === "NOT_DETECTED" || previous.status === "DETECTED") {
    return { type: "booking_opened", detectedAt: current.observedAt, sessionIds: sessions };
  }
  if (previous.status === "VERIFIED_OPEN") {
    const added = sessions.filter((id) => !oldSessions.has(id));
    if (added.length) return { type: "new_showtime", detectedAt: current.observedAt, sessionIds: added };
  }
  return null;
}
export function isFreshObservation(observedAt: string, now = Date.now(), maxAgeMs = 900000): boolean {
  const timestamp = Date.parse(observedAt);
  return Number.isFinite(timestamp) && timestamp <= now && now - timestamp <= maxAgeMs;
}
