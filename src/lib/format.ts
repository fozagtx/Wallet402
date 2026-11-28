export const shortAddr = (a: string | null | undefined, n = 4) => (a ? (a.length > n * 2 + 3 ? `${a.slice(0, n)}…${a.slice(-n)}` : a) : "—");

/** "just now", "5 min ago", "3 h ago", "2 d ago", then the date. */
export function ago(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.round(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";

/** "in 12 min" for a deadline, or "closed". */
export function until(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "";
  const s = Math.round((Date.parse(iso) - now) / 1000);
  if (s <= 0) return "closed";
  return s < 90 ? `in ${s} s` : `in ${Math.round(s / 60)} min`;
}
