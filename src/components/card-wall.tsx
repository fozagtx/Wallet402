"use client";

import Link from "next/link";
import { CreditCard } from "@/components/credit-card";
import { ago } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Order } from "@/lib/types";

/**
 * Issued cards as credit cards, newest first. A card the agent hasn't opened yet
 * glows; an opened one sits still.
 */
export function CardWall({ orders, agentName, max = 6 }: { orders: Order[]; agentName?: (o: Order) => string; max?: number }) {
  const cards = orders.filter((o) => o.last4 && (o.phase === "ready" || o.phase === "delivered")).slice(0, max);
  if (!cards.length) return null;
  return (
    <ul className="grid gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((o) => {
        const holder = agentName?.(o) ?? o.agents?.name ?? "agent";
        return (
          <li key={o.id} className="min-w-0">
            <CreditCard
              last4={o.last4}
              holder={holder}
              amount={fmtUsd(o.amount_cents)}
              expiry={o.exp_month && o.exp_year ? `${o.exp_month}/${o.exp_year.slice(-2)}` : null}
              live={o.phase === "ready"}
            />
            <div className="mt-2.5 flex items-baseline justify-between gap-2 px-1 text-[12px]">
              <Link href={`/agents/${o.agent_id}`} className="min-w-0 truncate text-ink/80 hover:underline">
                {o.purpose || "No purpose given"}
              </Link>
              <span className={`shrink-0 ${o.phase === "ready" ? "font-medium text-ink" : "text-muted"}`}>
                {o.phase === "ready" ? "waiting for the agent" : `opened ${ago(o.delivered_at)}`}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
