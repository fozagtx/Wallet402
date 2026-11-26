// Read-back lines, built only from the saved record so what's heard matches the screen.

/** 80000 cents → "800 US dollars"; 80050 → "800.50 US dollars". Full amounts, currency every time. */
export function spokenAmount(cents: number) {
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return `${whole.toLocaleString("en-US")}${rest ? `.${String(rest).padStart(2, "0")}` : ""} US dollars`;
}

export function spokenDate(iso: string | null) {
  if (!iso) return "no due date set";
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function invoiceScript(i: { client: string | null; work: string | null; total_cents: number; due_date: string | null; proof: string | null }) {
  return [
    `Invoice for ${i.client || "a client with no name yet"}.`,
    `${i.work || "Work delivered"}, ${spokenAmount(i.total_cents)}.`,
    `Due ${spokenDate(i.due_date)}.`,
    i.proof ? `Delivered work: ${i.proof}.` : "No delivered work link.",
    "Say confirm, or tap edit to change anything.",
  ].join(" ");
}

export function productScript(p: { title: string; format: string; price_cents: number; sections: number; summary: string | null }) {
  return [
    `${p.title}. A ${p.format.replace("-", " ")} with ${p.sections} section${p.sections === 1 ? "" : "s"}.`,
    `Price ${spokenAmount(p.price_cents)}, paid in USDC.`,
    p.summary ?? "",
    "Say confirm to list it, or tap edit to change anything.",
  ]
    .filter(Boolean)
    .join(" ");
}
