"use client";

import { Field } from "@/components/shell";

export type LimitsDraft = { daily_usd: string; limit_days: string; per_order_usd: string; lifetime_usd: string; approval_over_usd: string };

export const DEFAULT_LIMITS: LimitsDraft = { daily_usd: "20", limit_days: "5", per_order_usd: "20", lifetime_usd: "500", approval_over_usd: "" };

const dollars = (c: number) => (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2));

export const limitsFrom = (a: { per_order_cents: number; daily_cents: number; limit_days?: number; lifetime_cents: number; approval_over_cents: number | null }): LimitsDraft => ({
  daily_usd: dollars(a.daily_cents),
  limit_days: String(a.limit_days ?? 1),
  per_order_usd: dollars(a.per_order_cents),
  lifetime_usd: dollars(a.lifetime_cents),
  approval_over_usd: a.approval_over_cents === null ? "" : dollars(a.approval_over_cents),
});

/** What the API expects: an empty approval amount means "never ask". */
export const limitsBody = (d: LimitsDraft) => ({
  ...d,
  limit_days: Number(d.limit_days),
  approval_over_usd: d.approval_over_usd.trim() === "" ? null : d.approval_over_usd.trim(),
});

/** "Today" for a one-day limit, "Last 5 days" otherwise. */
export const periodLabel = (days: number | undefined) => ((days ?? 1) === 1 ? "Today" : `Last ${days} days`);

/** "$20 every 5 days" */
export const everyLabel = (days: number | undefined) => ((days ?? 1) === 1 ? "a day" : `every ${days} days`);

export function LimitsForm({ value, onChange }: { value: LimitsDraft; onChange: (v: LimitsDraft) => void }) {
  const set = (k: keyof LimitsDraft) => (v: string) => onChange({ ...value, [k]: v });
  const input = "num min-h-11 rounded-xl border border-line bg-paper/40 px-3 text-[15px] outline-none focus:border-ink";
  return (
    <div className="flex flex-col gap-4">
      <div>
        <span className="text-xs text-muted">Spending limit</span>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[15px]">
          <span>Can spend</span>
          <span className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
            <input aria-label="Amount" inputMode="decimal" value={value.daily_usd} onChange={(e) => set("daily_usd")(e.target.value)} className={`${input} w-24 pl-6`} />
          </span>
          <span>every</span>
          <input aria-label="Days" inputMode="numeric" value={value.limit_days} onChange={(e) => set("limit_days")(e.target.value.replace(/\D/g, ""))} className={`${input} w-16 text-center`} />
          <span>{value.limit_days === "1" ? "day" : "days"}</span>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Most per card" prefix="$" inputMode="decimal" value={value.per_order_usd} onChange={set("per_order_usd")} />
        <Field label="Most ever, in total" prefix="$" inputMode="decimal" value={value.lifetime_usd} onChange={set("lifetime_usd")} />
        <Field label="Ask me before cards over" prefix="$" inputMode="decimal" placeholder="never ask" value={value.approval_over_usd} onChange={set("approval_over_usd")} hint="Empty: never ask. 0: ask every time." />
      </div>
    </div>
  );
}
