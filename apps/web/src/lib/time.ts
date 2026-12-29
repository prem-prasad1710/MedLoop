/** Short human-friendly relative time, e.g. "5 min ago", "3 h ago", "2 days ago". */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffSeconds = Math.round((now.getTime() - then) / 1000);
  if (diffSeconds < 45) return "just now";
  if (diffSeconds < 3600) return `${Math.max(1, Math.round(diffSeconds / 60))} min ago`;
  if (diffSeconds < 86_400) return `${Math.round(diffSeconds / 3600)} h ago`;
  if (diffSeconds < 86_400 * 30) {
    const days = Math.round(diffSeconds / 86_400);
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(then));
}
