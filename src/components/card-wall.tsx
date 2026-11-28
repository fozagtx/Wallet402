"use client";

import Link from "next/link";
import { ago } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Order } from "@/lib/types";

/**
 * Issued cards, drawn like the card in the landing page's bento grid: the grey
 * gradient sheet on a dotted field, label top left, the amount in the accent.
 */
export function CardWall({ orders, agentName, max = 6 }: { orders: Order[]; agentName?: (o: Order) => string; max?: number }) {
  const cards = orders.filter((o) => o.last4 && (o.phase === "ready" || o.phase === "delivered")).slice(0, max);
  if (!cards.length) return null;
  return (
    <div className="relative isolate overflow-hidden rounded-[12px] p-3 sm:p-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.055]"
        style={{ backgroundImage: "radial-gradient(circle,currentColor .65px,transparent .75px)", backgroundSize: "11px 11px" }}
      />
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((o) => {
          const ready = o.phase === "ready";
          const rows: [string, React.ReactNode][] = [
            ["Agent", agentName?.(o) ?? o.agents?.name ?? "agent"],
            ["For", o.purpose || "—"],
            ["Expires", o.exp_month && o.exp_year ? `${o.exp_month}/${o.exp_year.slice(-2)}` : "—"],
            ["Status", ready ? "waiting for the agent" : `opened ${ago(o.delivered_at)}`],
          ];
          return (
            <li
              key={o.id}
              className="relative min-w-0 overflow-hidden rounded-[10px] border border-black/[0.16] bg-[linear-gradient(145deg,#f5f5f2_0%,#eaeae6_46%,#dededa_100%)] p-4 shadow-[inset_0_1px_rgba(255,255,255,.9),0_18px_42px_rgba(24,24,27,.14),0_3px_8px_rgba(24,24,27,.08)]"
            >
              <div className="flex items-start justify-between text-zinc-500">
                <span className="mono text-[12px]">Visa •••• {o.last4}</span>
                <span className="relative mt-0.5 size-4 rounded-full bg-zinc-500">
                  <span className="absolute right-0 top-1/2 h-2 w-2 -translate-y-1/2 rounded-l-full bg-[#e7e7e3]" />
                </span>
              </div>
              <div className="mt-2 whitespace-nowrap">
                <span className={`num text-[28px] font-medium tracking-[-0.055em] ${ready ? "text-[#a4b000]" : "text-zinc-600"}`}>{fmtUsd(o.amount_cents)}</span>
              </div>
              <div className="mt-4 space-y-2">
                <div className="h-1 w-[42%] rounded-full bg-black/[0.08]" />
                <div className="h-1 w-[27%] rounded-full bg-black/[0.055]" />
              </div>
              <dl className="mt-4 space-y-1.5 text-[12px]">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-4">
                    <dt className="shrink-0 text-zinc-500">{k}</dt>
                    <dd className={`min-w-0 truncate text-right ${k === "Status" && ready ? "font-medium text-zinc-900" : "text-zinc-700"}`}>
                      {k === "Agent" ? (
                        <Link href={`/agents/${o.agent_id}`} className="hover:underline">
                          {v}
                        </Link>
                      ) : (
                        v
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
