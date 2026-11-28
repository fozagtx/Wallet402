"use client";

import { Field } from "@/components/shell";

export type LimitsDraft = { per_order_usd: string; daily_usd: string; lifetime_usd: string; approval_over_usd: string };

export const DEFAULT_LIMITS: LimitsDraft = { per_order_usd: "25", daily_usd: "100", lifetime_usd: "500", approval_over_usd: "" };

const dollars = (c: number) => (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2));

export const limitsFrom = (a: { per_order_cents: number; daily_cents: number; lifetime_cents: number; approval_over_cents: number | null }): LimitsDraft => ({
  per_order_usd: dollars(a.per_order_cents),
  daily_usd: dollars(a.daily_cents),
  lifetime_usd: dollars(a.lifetime_cents),
  approval_over_usd: a.approval_over_cents === null ? "" : dollars(a.approval_over_cents),
});

/** What the API expects: an empty approval threshold means "never ask". */
export const limitsBody = (d: LimitsDraft) => ({ ...d, approval_over_usd: d.approval_over_usd.trim() === "" ? null : d.approval_over_usd.trim() });

export function LimitsForm({ value, onChange }: { value: LimitsDraft; onChange: (v: LimitsDraft) => void }) {
  const set = (k: keyof LimitsDraft) => (v: string) => onChange({ ...value, [k]: v });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Most per card" prefix="$" inputMode="decimal" value={value.per_order_usd} onChange={set("per_order_usd")} />
      <Field label="Most in 24 hours" prefix="$" inputMode="decimal" value={value.daily_usd} onChange={set("daily_usd")} />
      <Field label="Most ever (lifetime)" prefix="$" inputMode="decimal" value={value.lifetime_usd} onChange={set("lifetime_usd")} />
      <Field
        label="Ask me for cards over"
        prefix="$"
        inputMode="decimal"
        placeholder="never ask"
        value={value.approval_over_usd}
        onChange={set("approval_over_usd")}
        hint="Empty: never ask. 0: ask for every card."
      />
    </div>
  );
}
