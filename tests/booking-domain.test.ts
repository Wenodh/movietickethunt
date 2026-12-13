import test from "node:test";
import assert from "node:assert/strict";
import { detectBookingTransition, isFreshObservation } from "../lib/booking/status-machine.ts";
import { normalizeTitle, parseProviderDate } from "../lib/booking/normalization.ts";
import { createBookingEventKey } from "../lib/booking/event-key.ts";

test("first observation is a baseline and does not alert", () => {
  assert.equal(detectBookingTransition(null, { status: "VERIFIED_OPEN", observedAt: "2026-12-10T10:00:00Z", sessionIds: ["s1"] }), null);
});
test("detected then verified creates booking-open event", () => {
  const event = detectBookingTransition({ status: "DETECTED", observedAt: "2026-12-10T09:00:00Z" }, { status: "VERIFIED_OPEN", observedAt: "2026-12-10T10:00:00Z", sessionIds: ["s1"] });
  assert.equal(event?.type, "booking_opened");
});
test("out-of-order and invalid observations never emit events", () => {
  const previous = { status: "DETECTED" as const, observedAt: "2026-12-10T10:00:00Z" };
  assert.equal(detectBookingTransition(previous, { status: "VERIFIED_OPEN", observedAt: "2026-12-10T09:59:00Z" }), null);
  assert.equal(detectBookingTransition(previous, { status: "VERIFIED_OPEN", observedAt: "not-a-date" }), null);
  assert.equal(detectBookingTransition(previous, { status: "VERIFIED_OPEN", observedAt: "2026-12-10T10:00:00Z" }), null);
});
test("unknown and stale states never emit events", () => {
  const previous = { status: "NOT_DETECTED" as const, observedAt: "2026-12-10T09:00:00Z" };
  assert.equal(detectBookingTransition(previous, { status: "UNKNOWN", observedAt: "2026-12-10T10:00:00Z" }), null);
  assert.equal(detectBookingTransition(previous, { status: "STALE", observedAt: "2026-12-10T10:00:00Z" }), null);
});
test("new sessions create new-showtime event", () => {
  const event = detectBookingTransition({ status: "VERIFIED_OPEN", observedAt: "2026-12-10T09:00:00Z", sessionIds: ["s1"] }, { status: "VERIFIED_OPEN", observedAt: "2026-12-10T10:00:00Z", sessionIds: ["s1","s2"] });
  assert.equal(event?.type, "new_showtime");
  assert.deepEqual(event?.sessionIds, ["s2"]);
});
test("freshness rejects invalid, future and expired observations", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  assert.equal(isFreshObservation("2026-12-10T09:55:00Z", now), true);
  assert.equal(isFreshObservation("2026-12-10T09:00:00Z", now), false);
  assert.equal(isFreshObservation("2026-12-10T10:01:00Z", now), false);
  assert.equal(isFreshObservation("invalid", now), false);
});
test("booking-open event keys ignore changing session payloads", () => {
  const a = createBookingEventKey({ providerId: "bms", regionCode: "HYD", eventCode: "E1", type: "booking_opened", sessionIds: ["1"] });
  const b = createBookingEventKey({ providerId: "bms", regionCode: "HYD", eventCode: "E1", type: "booking_opened", sessionIds: ["1", "2"] });
  assert.equal(a, b);
});
test("event key encoding cannot collide on identifier delimiters", () => {
  const a = createBookingEventKey({ providerId: "a|b", regionCode: "c", eventCode: "d", type: "booking_opened" });
  const b = createBookingEventKey({ providerId: "a", regionCode: "b|c", eventCode: "d", type: "booking_opened" });
  assert.notEqual(a, b);
});
test("date parser validates calendar dates", () => {
  assert.equal(parseProviderDate("20261210"), "2026-12-10");
  assert.equal(parseProviderDate("20260230"), null);
});
test("movie title normalization collapses whitespace", () => {
  assert.equal(normalizeTitle(" Movie   Title "), "movie title");
});
test("event keys are stable across session ordering", () => {
  const a = createBookingEventKey({ providerId: "bms", regionCode: "HYD", eventCode: "E1", type: "new_showtime", sessionIds: ["2","1"] });
  const b = createBookingEventKey({ providerId: "bms", regionCode: "HYD", eventCode: "E1", type: "new_showtime", sessionIds: ["1","2"] });
  assert.equal(a,b);
});
