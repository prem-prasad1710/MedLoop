import { describe, expect, it } from "vitest";
import { daysBetween, expiryStatusFor, formatINR, isoToMonthInput, monthInputToIsoLastDay, todayIso } from "./date";
import { formatRelativeTime } from "./time";

describe("expiry classification (mirrors the backend rules)", () => {
  const today = "2026-06-15";

  it("returns UNKNOWN when no expiry date is recorded", () => {
    expect(expiryStatusFor(null, today)).toBe("UNKNOWN");
    expect(expiryStatusFor("", today)).toBe("UNKNOWN");
    expect(expiryStatusFor(undefined, today)).toBe("UNKNOWN");
  });

  it("marks past dates as EXPIRED", () => {
    expect(expiryStatusFor("2026-06-14", today)).toBe("EXPIRED");
    expect(daysBetween(today, "2026-06-14")).toBe(-1);
  });

  it("treats today through +30 days as EXPIRING_SOON (inclusive boundaries)", () => {
    expect(expiryStatusFor("2026-06-15", today)).toBe("EXPIRING_SOON");
    expect(expiryStatusFor("2026-06-16", today)).toBe("EXPIRING_SOON");
    expect(expiryStatusFor("2026-07-15", today)).toBe("EXPIRING_SOON");
    expect(daysBetween(today, "2026-07-15")).toBe(30);
  });

  it("only marks dates beyond 30 days as SAFE (within recorded expiry)", () => {
    expect(expiryStatusFor("2026-07-16", today)).toBe("SAFE");
    expect(daysBetween(today, "2026-07-16")).toBe(31);
  });
});

describe("month input conversion (pack expiry months end on the last day)", () => {
  it("converts month values to the last day of that month", () => {
    expect(monthInputToIsoLastDay("2027-12")).toBe("2027-12-31");
    expect(monthInputToIsoLastDay("2027-09")).toBe("2027-09-30");
    expect(monthInputToIsoLastDay("2027-02")).toBe("2027-02-28");
    expect(monthInputToIsoLastDay("2028-02")).toBe("2028-02-29");
  });

  it("returns null for empty or malformed values instead of guessing", () => {
    expect(monthInputToIsoLastDay("")).toBeNull();
    expect(monthInputToIsoLastDay(null)).toBeNull();
    expect(monthInputToIsoLastDay("2027-13")).toBeNull();
    expect(monthInputToIsoLastDay("not-a-month")).toBeNull();
  });

  it("round-trips ISO dates to month input values", () => {
    expect(isoToMonthInput("2027-09-30")).toBe("2027-09");
    expect(isoToMonthInput(null)).toBe("");
  });
});

describe("formatting helpers", () => {
  it("formats local dates as YYYY-MM-DD", () => {
    expect(todayIso(new Date(2026, 11, 28, 23, 59))).toBe("2026-12-28");
    expect(todayIso(new Date(2026, 0, 5, 0, 1))).toBe("2026-01-05");
  });

  it("formats Indian rupees with paise only when present", () => {
    expect(formatINR(120)).toBe("₹120");
    expect(formatINR(31.5)).toBe("₹31.50");
    expect(formatINR(1234.5)).toBe("₹1,234.50");
  });

  it("formats relative notification times", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    expect(formatRelativeTime("2026-12-28T11:59:50Z", now)).toBe("just now");
    expect(formatRelativeTime("2026-12-28T11:30:00Z", now)).toBe("30 min ago");
    expect(formatRelativeTime("2026-12-28T09:00:00Z", now)).toBe("3 h ago");
    expect(formatRelativeTime("2026-12-26T12:00:00Z", now)).toBe("2 days ago");
  });
});
