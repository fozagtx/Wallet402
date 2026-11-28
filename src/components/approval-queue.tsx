"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, ErrorLine } from "@/components/shell";
import { everyLabel } from "@/components/limits-form";
import { useApi, useInterval, useLive, useLoad, useOwnerEvents } from "@/lib/client";
import { ago } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Agent, Order } from "@/lib/types";

/** Cards waiting for your OK, at the top of the Cards page. Shows nothing when none are waiting. */
export function ApprovalQueue({ onDecided }: { onDecided?: () => void }) {
  const { call } = useApi();
  const queue = useLoad<{ orders: Order[] }>("/api/orders?phase=awaiting_approval");
  const fleet = useLoad<{ agents: Agent[] }>("/api/agents");
  const live = useLive();
  const reload = () => {
    queue.reload();
    fleet.reload();
  };
  useOwnerEvents((e) => (e.event === "order" || e.event === "agent") && reload());
  useInterval(reload, live ? 60_000 : 10_000);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<{ id: string; msg: string } | null>(null);

  const orders = queue.data?.orders ?? [];
  if (!orders.length) return null;
  const agentOf = (id: string) => fleet.data?.agents.find((a) => a.id === id);

  async function decide(o: Order, approve: boolean) {
    setBusy(o.id);
    setErr(null);
    try {
      await call(`/api/orders/${o.id}/decision`, { approve, note: notes[o.id] ?? "" });
      reload();
      onDecided?.();
    } catch (e) {
      setErr({ id: o.id, msg: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mb-6">
      <h2 className="mb-3 text-[15px] font-semibold">
        Waiting for your OK <span className="num ml-1 rounded-full bg-alert/10 px-2 py-0.5 text-[12px] text-alert">{orders.length}</span>
      </h2>
      <ul className="flex flex-col gap-3">
        {orders.map((o) => {
          const a = agentOf(o.agent_id);
          const left = a ? Math.min(a.daily_cents - a.spend.day_cents, a.lifetime_cents - a.spend.lifetime_cents) : null;
          return (
            <li key={o.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[14px]">
                    <Link href={`/agents/${o.agent_id}`} className="font-semibold hover:underline">
                      {o.agents?.name ?? "Agent"}
                    </Link>{" "}
                    <span className="text-muted">wants a card for · {ago(o.created_at)}</span>
                  </p>
                  <p className="num mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em]">{fmtUsd(o.amount_cents)}</p>
                  <p className="mt-2 max-w-xl text-[15px] text-ink/85">{o.purpose ? `“${o.purpose}”` : <span className="text-muted">It didn’t say what for.</span>}</p>
                  {a ? (
                    <p className="mt-2 text-[12px] text-muted">
                      Its limit is {fmtUsd(a.daily_cents)} {everyLabel(a.limit_days)}, and it has spent {fmtUsd(a.spend.day_cents)}.{" "}
                      {left !== null && left < o.amount_cents ? (
                        <span className="text-alert">This is more than it has left ({fmtUsd(Math.max(left, 0))}).</span>
                      ) : (
                        <>{fmtUsd(Math.max(left ?? 0, 0))} left.</>
                      )}
                    </p>
                  ) : null}
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
                  <input
                    value={notes[o.id] ?? ""}
                    onChange={(e) => setNotes((n) => ({ ...n, [o.id]: e.target.value }))}
                    placeholder="Note to the agent (optional)"
                    aria-label="Note to the agent"
                    className="min-h-10 w-full rounded-full border border-line bg-paper/40 px-4 text-[13px] outline-none focus:border-ink sm:w-64"
                  />
                  <div className="flex gap-2">
                    <Button kind="danger" small disabled={busy === o.id} onClick={() => void decide(o, false)}>
                      Say no
                    </Button>
                    <Button small disabled={busy === o.id} onClick={() => void decide(o, true)}>
                      Approve
                    </Button>
                  </div>
                </div>
              </div>
              {err?.id === o.id ? (
                <div className="mt-3">
                  <ErrorLine>{err.msg}</ErrorLine>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
