"use client";

import Link from "next/link";
import { useDeskState } from "@/components/card-desk";
import { useInterval, useLive, useLoad, useOwnerEvents } from "@/lib/client";
import { fmtUsd } from "@/lib/money";
import type { Agent } from "@/lib/types";

/** The fleet at a glance: spent today, agents running, approvals waiting. Updates live. */
export function SidebarSummary() {
  const { data, reload } = useLoad<{ agents: Agent[] }>("/api/agents");
  const live = useLive();
  const desk = useDeskState();
  useOwnerEvents((e) => (e.event === "order" || e.event === "agent") && reload());
  useInterval(reload, live ? 60_000 : 15_000);

  const agents = data?.agents ?? null;
  const today = (agents ?? []).reduce((s, a) => s + a.spend.day_cents, 0);
  const active = (agents ?? []).filter((a) => a.status === "active").length;
  const suspended = (agents ?? []).filter((a) => a.status === "suspended").length;
  const waiting = (agents ?? []).reduce((s, a) => s + a.spend.pending_approvals, 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-[12px] border border-line bg-paper/60 p-3.5">
        <div className="px-1 text-[11px] font-medium uppercase tracking-wider text-muted">Today</div>
        {agents === null ? (
          <div className="mt-3 space-y-2 px-1">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-8 animate-pulse rounded-lg bg-sunk" />
            ))}
          </div>
        ) : (
          <ul className="mt-2.5 flex flex-col gap-1">
            <Line label="Spent today" value={fmtUsd(today)} note={`${agents.length} agent${agents.length === 1 ? "" : "s"}`} />
            <Line label="Agents on" value={String(active)} note={suspended ? `${suspended} paused` : "none paused"} noteTone={suspended ? "alert" : undefined} />
            <li>
              <Link href="/cards" className="flex items-baseline justify-between gap-2 rounded-lg px-1 py-1.5 hover:bg-sunk/70">
                <span className="block text-[13px] text-ink/80">Need your OK</span>
                <span className={`num shrink-0 text-[14px] font-semibold ${waiting ? "text-alert" : "text-ink"}`}>{waiting}</span>
              </Link>
            </li>
          </ul>
        )}
        {agents && agents.length === 0 ? (
          <Link href="/agents?new=1" className="mt-2 block rounded-lg px-1 py-1.5 text-[12px] text-muted underline underline-offset-2 hover:text-ink">
            No agents yet: add your first one
          </Link>
        ) : null}
      </div>

      {/* Only shows when there is something to see: a card being made, or one that failed. */}
      {desk.state === "idle" ? null : (
      <Link href="/cards" className="block rounded-[12px] border border-line bg-paper/60 p-3.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Cards</span>
          <span className="flex items-center gap-1.5 text-[11px] text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${desk.state === "error" ? "bg-alert" : desk.state === "working" ? "bg-[var(--glow-2)]" : "bg-ok"}`} />
            {desk.state === "working" ? "making a card" : desk.state === "error" ? "needs you" : "ready"}
          </span>
        </div>
        <p className={`mt-1.5 line-clamp-2 px-1 text-[12px] leading-snug ${desk.state === "error" ? "text-alert" : "text-ink/75"}`}>{desk.message}</p>
      </Link>
      )}
    </div>
  );
}

function Line({ label, value, note, tone, noteTone }: { label: string; value: string; note: string; tone?: "ok" | "alert"; noteTone?: "alert" }) {
  return (
    <li className="flex items-baseline justify-between gap-2 rounded-lg px-1 py-1.5">
      <span className="min-w-0">
        <span className="block text-[13px] text-ink/80">{label}</span>
        <span className={`block text-[11px] ${noteTone === "alert" ? "text-alert" : "text-muted"}`}>{note}</span>
      </span>
      <span className={`num shrink-0 text-[14px] font-semibold ${tone === "ok" ? "text-ok" : tone === "alert" ? "text-alert" : "text-ink"}`}>{value}</span>
    </li>
  );
}
