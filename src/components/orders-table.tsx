"use client";

import Link from "next/link";
import { StatusPill } from "@/components/shell";
import { EXPLORER } from "@/lib/config";
import { ago } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Order } from "@/lib/types";

/** Card orders, newest first. `actions` adds a cell per row (retry, approve…). */
export function OrdersTable({ orders, showAgent, actions }: { orders: Order[]; showAgent?: boolean; actions?: (o: Order) => React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-[13px]">
        <thead>
          <tr className="border-b border-line text-[12px] text-muted">
            <th className="py-2 pr-3 font-medium">When</th>
            {showAgent ? <th className="py-2 pr-3 font-medium">Agent</th> : null}
            <th className="py-2 pr-3 font-medium">Card</th>
            <th className="py-2 pr-3 font-medium">For</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 pr-3 font-medium">Paid</th>
            {actions ? <th className="py-2 font-medium" /> : null}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="border-b border-dashed border-line align-top last:border-0">
              <td className="whitespace-nowrap py-2.5 pr-3 text-muted">{ago(o.created_at)}</td>
              {showAgent ? (
                <td className="py-2.5 pr-3">
                  <Link href={`/agents/${o.agent_id}`} className="font-medium hover:underline">
                    {o.agents?.name ?? "agent"}
                  </Link>
                </td>
              ) : null}
              <td className="whitespace-nowrap py-2.5 pr-3">
                <span className="num font-semibold">{fmtUsd(o.amount_cents)}</span>
                {o.last4 ? (
                  <span className="mono ml-2 text-muted">
                    •••• {o.last4}
                    {o.issuer === "demo" ? <span className="ml-1 rounded bg-sunk px-1 text-[10px] uppercase">test</span> : null}
                  </span>
                ) : null}
              </td>
              <td className="max-w-[220px] py-2.5 pr-3 text-ink/80">
                <span className="line-clamp-2">{o.purpose || "—"}</span>
                {o.error ? <span className="mt-0.5 block text-[12px] text-alert">{o.error}</span> : null}
                {o.decision_note ? <span className="mt-0.5 block text-[12px] text-muted">“{o.decision_note}”</span> : null}
              </td>
              <td className="py-2.5 pr-3">
                <StatusPill status={o.phase} />
              </td>
              <td className="whitespace-nowrap py-2.5 pr-3">
                {o.tx_ref ? (
                  <a href={EXPLORER(o.tx_ref)} target="_blank" rel="noreferrer" className="mono text-[12px] text-muted underline decoration-line underline-offset-2 hover:text-ink">
                    {o.tx_ref.slice(0, 8)}…
                  </a>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
              {actions ? <td className="py-2 text-right">{actions(o)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
