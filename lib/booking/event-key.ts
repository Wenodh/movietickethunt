import { createHash } from "node:crypto";
import type { BookingEventType } from "./status-machine.ts";
export function createBookingEventKey(input: { providerId: string; regionCode: string; eventCode: string; venueCode?: string; sessionIds?: string[]; type: BookingEventType }): string {
  const value = [input.providerId.trim(), input.regionCode.trim(), input.eventCode.trim(), input.venueCode?.trim() ?? "*", input.type, [...new Set(input.sessionIds ?? [])].sort().join(",")].join("|");
  return createHash("sha256").update(value).digest("hex");
}
