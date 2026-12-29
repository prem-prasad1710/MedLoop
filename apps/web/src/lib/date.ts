import type { ExpiryStatus } from "@/types/api";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Returns today's date as YYYY-MM-DD in the browser's local timezone. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Whole days from `fromIso` to `toIso` for date-only strings (UTC math avoids DST drift). */
export function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

/**
 * Mirrors the backend ExpiryCalculator. Only reflects the recorded expiry date — never a clinical
 * judgement that a medicine is safe to consume.
 */
export function expiryStatusFor(expiryDate: string | null | undefined, today: string, soonDays = 30): ExpiryStatus {
  if (!expiryDate) return "UNKNOWN";
  const days = daysBetween(today, expiryDate);
  if (days < 0) return "EXPIRED";
  if (days <= soonDays) return "EXPIRING_SOON";
  return "SAFE";
}

/** Converts a month input value (YYYY-MM) to the last day of that month (how pack expiry dates are read). */
export function monthInputToIsoLastDay(month: string | null | undefined): string | null {
  if (!month) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]);
  if (monthIndex < 1 || monthIndex > 12) return null;
  const lastDay = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  return `${match[1]}-${match[2]}-${String(lastDay).padStart(2, "0")}`;
}

export function isoToMonthInput(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 7);
}

export function toDate(value: string): Date {
  return DATE_ONLY.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
}

export function formatDate(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatMonthYear(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(date);
}

export function formatDateTime(value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatRelativeDays(days: number | null | undefined): string {
  if (days === null || days === undefined) return "";
  if (days === 0) return "today";
  if (days === 1) return "in 1 day";
  if (days > 1) return `in ${days} days`;
  if (days === -1) return "1 day ago";
  return `${Math.abs(days)} days ago`;
}

export function formatINR(value: number): string {
  const hasPaise = Math.abs(value % 1) > 0.001;
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: hasPaise ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
