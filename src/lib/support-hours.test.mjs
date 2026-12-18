// Run with: node src/lib/support-hours.test.mjs   (Node 22.18+ loads the .ts file directly)
import assert from "node:assert/strict";
import test from "node:test";
import { getSupportStatus, formatHour } from "./support-hours.ts";

// 2026-11-16 is a Monday. India is UTC+5:30, so 09:00 IST is 03:30 UTC.
const at = (iso) => getSupportStatus(new Date(iso));

test("opens exactly at 09:00 IST on a weekday", () => {
  assert.equal(at("2026-11-16T03:29:59Z").open, false);
  const open = at("2026-11-16T03:30:00Z");
  assert.equal(open.open, true);
  assert.equal(open.closesAt, "2026-11-16T12:30:00.000Z");
  assert.equal(open.pill, "Customer care: open now · till 6pm");
});

test("closes exactly at 18:00 IST", () => {
  assert.equal(at("2026-11-16T12:29:59Z").open, true);
  const closed = at("2026-11-16T12:30:00Z");
  assert.equal(closed.open, false);
  assert.equal(closed.opensAt, "2026-11-17T03:30:00.000Z"); // Tuesday 09:00 IST
  assert.equal(closed.pill, "Offline · opens Tue 9am");
});

test("before opening on a weekday it opens the same day", () => {
  const early = at("2026-11-16T01:00:00Z"); // 06:30 IST Monday
  assert.equal(early.open, false);
  assert.equal(early.opensAt, "2026-11-16T03:30:00.000Z");
  assert.equal(early.opensLabel, "Mon 9am");
});

test("Saturday is a working day", () => {
  const friday = at("2026-11-20T13:00:00Z");
  assert.equal(friday.open, false);
  assert.equal(friday.pill, "Offline · opens Sat 9am");
  const saturday = at("2026-11-21T05:00:00Z");
  assert.equal(saturday.open, true);
  assert.equal(saturday.closesAt, "2026-11-21T12:30:00.000Z");
});

test("Saturday evening and Sunday open on Monday", () => {
  for (const iso of ["2026-11-21T13:00:00Z", "2026-11-22T10:00:00Z"]) {
    const status = at(iso);
    assert.equal(status.open, false, iso);
    assert.equal(status.opensAt, "2026-11-23T03:30:00.000Z", iso);
    assert.equal(status.pill, "Offline · opens Mon 9am", iso);
    assert.match(status.opensLabelLong, /^Monday 23 November, 9am IST$/);
  }
});

test("uses India's calendar day, not UTC's", () => {
  // Friday 19:00 UTC is already Saturday 00:30 in India: closed.
  assert.equal(at("2026-11-20T19:00:00Z").open, false);
  // Sunday 20:00 UTC is Monday 01:30 in India: closed, opens later that same Monday.
  const status = at("2026-11-22T20:00:00Z");
  assert.equal(status.open, false);
  assert.equal(status.opensAt, "2026-11-23T03:30:00.000Z");
  // Monday 03:40 UTC is Monday 09:10 in India: open.
  assert.equal(at("2026-11-23T03:40:00Z").open, true);
});

test("month and year rollovers", () => {
  // Thursday 31 December 2026, 19:00 IST -> opens Thursday 1 January 2027.
  const status = at("2026-12-31T13:30:00Z");
  assert.equal(status.open, false);
  assert.equal(status.opensAt, "2027-01-01T03:30:00.000Z");
  assert.match(status.opensLabelLong, /^Friday 1 January, 9am IST$/);
});

test("formatHour", () => {
  assert.equal(formatHour(9), "9am");
  assert.equal(formatHour(12), "12pm");
  assert.equal(formatHour(18), "6pm");
  assert.equal(formatHour(0), "12am");
});
