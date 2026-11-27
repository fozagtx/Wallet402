"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApi, useMe, useOwnerChannel } from "@/lib/client";
import { displayStatus, fmtUsd, type InvoiceStatus } from "@/lib/money";

type Row = { id: string; status: InvoiceStatus; total_cents: number; due_date: string | null };

/** The freelancer's money at a glance: paid, waiting on clients, overdue. Updates live. */
export function SidebarSummary() {
  const { call, isAuthenticated } = useApi();
  const { me } = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const load = useCallback(() => {
    call<{ invoices: Row[] }>("/api/invoices").then((r) => setRows(r.invoices), () => setRows([]));
  }, [call]);
  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);
  const onEvent = useCallback((e: string) => e === "invoice" && load(), [load]);
  useOwnerChannel(me?.profile.realtime_key, onEvent);

  const sum = (pred: (r: Row & { d: string }) => boolean) => {
    const xs = (rows ?? []).map((r) => ({ ...r, d: displayStatus(r.status, r.due_date) })).filter(pred);
    return { cents: xs.reduce((a, r) => a + r.total_cents, 0), n: xs.length };
  };
  const paid = sum((r) => r.d === "paid");
  const waiting = sum((r) => r.d === "sent");
  const overdue = sum((r) => r.d === "overdue");

  return (
    <div className="rounded-[13px] border border-line bg-paper/60 p-3.5">
      <div className="px-1 text-[11px] font-medium uppercase tracking-wider text-muted">Your money</div>
      {rows === null ? (
        <div className="mt-3 space-y-2 px-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-8 animate-pulse rounded-lg bg-sunk" />
          ))}
        </div>
      ) : (
        <ul className="mt-2.5 flex flex-col gap-1">
          <Line label="Paid" value={fmtUsd(paid.cents)} note={`${paid.n} invoice${paid.n === 1 ? "" : "s"}`} tone="ok" />
          <Line label="Waiting on clients" value={fmtUsd(waiting.cents)} note={`${waiting.n} sent`} />
          <Line label="Overdue" value={fmtUsd(overdue.cents)} note={`${overdue.n} late`} tone={overdue.n ? "alert" : undefined} />
        </ul>
      )}
      {rows && rows.length === 0 ? (
        <Link href="/invoices/new" className="mt-2 block rounded-lg px-1 py-1.5 text-[12px] text-muted underline underline-offset-2 hover:text-ink">
          No invoices yet: make your first one
        </Link>
      ) : null}
    </div>
  );
}

function Line({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "ok" | "alert" }) {
  return (
    <li className="flex items-baseline justify-between gap-2 rounded-lg px-1 py-1.5">
      <span className="min-w-0">
        <span className="block text-[13px] text-ink/80">{label}</span>
        <span className="block text-[11px] text-muted">{note}</span>
      </span>
      <span className={`num shrink-0 text-[14px] font-semibold ${tone === "ok" ? "text-ok" : tone === "alert" ? "text-alert" : "text-ink"}`}>{value}</span>
    </li>
  );
}
