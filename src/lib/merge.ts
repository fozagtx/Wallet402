// The agent chain's merge step, kept pure so it can be tested.
// Extracted facts fill empty fields. Spoken values stay where no source exists.
import { dollarsToCents, itemsTotal, type LineItem } from "@/lib/money";
import type { InvoiceDraft, JobResult } from "@/lib/schemas";

export function spokenItems(d: Pick<InvoiceDraft, "work" | "quantity" | "unit_rate" | "total">): LineItem[] {
  const description = d.work || "Work delivered";
  if (d.quantity && d.unit_rate) return [{ description, quantity: d.quantity, unit_rate_cents: dollarsToCents(d.unit_rate) }];
  if (d.total) return [{ description, quantity: 1, unit_rate_cents: dollarsToCents(d.total) }];
  return [];
}

export function spokenTotal(d: Pick<InvoiceDraft, "work" | "quantity" | "unit_rate" | "total">): number | null {
  if (d.total) return dollarsToCents(d.total);
  const items = spokenItems(d);
  return items.length ? itemsTotal(items) : null;
}

/** Line items stated by the scope/rate page, or none. Never fills a missing rate. */
export function sourceItems(s: JobResult<"scope_rate">, url: string | null, fallbackDescription: string): LineItem[] {
  const items = s.line_items
    .filter((l) => l.unit_rate !== null && l.unit_rate !== undefined)
    .map((l) => ({ description: l.description, quantity: l.quantity ?? 1, unit_rate_cents: dollarsToCents(l.unit_rate!), source_url: url }));
  if (items.length) return items;
  const description = s.scope || fallbackDescription;
  if (s.rate && s.hours) return [{ description, quantity: s.hours, unit_rate_cents: dollarsToCents(s.rate), source_url: url }];
  if (s.fixed_price) return [{ description, quantity: 1, unit_rate_cents: dollarsToCents(s.fixed_price), source_url: url }];
  return [];
}

/** "Net 7", "due within 14 days", "7 days" → 7. */
export function termsToDays(terms: string | null | undefined): number | null {
  if (!terms) return null;
  const m = terms.match(/(\d{1,3})\s*(?:days?|d\b)/i) ?? terms.match(/net\s*(\d{1,3})/i);
  return m ? Number(m[1]) : null;
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Spoken due date wins (the freelancer said it); otherwise the page's terms. */
export function dueDate(d: Pick<InvoiceDraft, "due_date" | "due_in_days">, today: string, terms?: string | null): string | null {
  if (d.due_date && /^\d{4}-\d{2}-\d{2}$/.test(d.due_date)) return d.due_date;
  if (d.due_in_days !== null && d.due_in_days !== undefined && d.due_in_days >= 0) return addDays(today, Math.round(d.due_in_days));
  const days = termsToDays(terms);
  return days !== null ? addDays(today, days) : null;
}

/** Fill only what's empty. Returns the patch and which fields came from the source. */
export function fillEmpty<T extends Record<string, unknown>>(current: T, extracted: Partial<Record<keyof T, unknown>>) {
  const patch: Partial<T> = {};
  const filled: (keyof T)[] = [];
  for (const k of Object.keys(extracted) as (keyof T)[]) {
    const v = extracted[k];
    if (v === null || v === undefined || v === "") continue;
    if (current[k] === null || current[k] === undefined || current[k] === "") {
      patch[k] = v as T[keyof T];
      filled.push(k);
    }
  }
  return { patch, filled };
}
