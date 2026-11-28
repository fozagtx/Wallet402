// What the agent is told when the policy engine (create_card_order in SQL) says no.
import { fmtUsd } from "@/lib/money";

export type Breach = { error: string; limit_cents?: number; remaining_cents?: number; phase?: string; period_days?: number };

/** "every day" / "every 5 days" */
export const everyDays = (d: number) => (d === 1 ? "every day" : `every ${d} days`);

export function refusal(b: Breach): { status: number; code: string; message: string } {
  const lim = fmtUsd(b.limit_cents ?? 0);
  const left = fmtUsd(b.remaining_cents ?? 0);
  switch (b.error) {
    case "over_per_order_limit":
      return { status: 403, code: b.error, message: `That's over this agent's ${lim} limit per card.` };
    case "over_daily_limit":
      return { status: 403, code: b.error, message: `That's over this agent's limit of ${lim} ${everyDays(b.period_days ?? 1)}. ${left} is left.` };
    case "over_lifetime_limit":
      return { status: 403, code: b.error, message: `That's over this agent's ${lim} lifetime limit. ${left} is left.` };
    case "agent_suspended":
      return { status: 403, code: b.error, message: "This agent is paused. Its owner has to resume it before it can buy cards." };
    case "agent_not_active":
      return { status: 403, code: b.error, message: "This agent hasn't been claimed yet." };
    case "agent_not_claimed":
      return { status: 409, code: b.error, message: "The agent hasn't claimed its code yet, so it can't be switched on." };
    case "agent_not_found":
    case "order_not_found":
      return { status: 404, code: b.error, message: b.error === "agent_not_found" ? "Agent not found." : "Order not found." };
    case "not_awaiting_approval":
      return { status: 409, code: b.error, message: `This order is already ${humanPhase(b.phase ?? "")}.` };
    case "not_awaiting_payment":
      return { status: 409, code: b.error, message: `This order is ${humanPhase(b.phase ?? "")}; it can't be paid now.` };
    default:
      return { status: 400, code: b.error, message: b.error.replace(/_/g, " ") };
  }
}

export const PHASES = ["awaiting_approval", "awaiting_payment", "paid", "issuing", "ready", "delivered", "rejected", "cancelled", "expired", "failed"] as const;
export type Phase = (typeof PHASES)[number];

export function humanPhase(p: string) {
  return (
    {
      awaiting_approval: "waiting for approval",
      awaiting_payment: "waiting for payment",
      paid: "paid, card being issued",
      issuing: "issuing the card",
      ready: "ready",
      delivered: "delivered",
      rejected: "rejected",
      cancelled: "cancelled",
      expired: "expired",
      failed: "failed",
    } as Record<string, string>
  )[p] ?? p;
}

/** Phases that still need someone to act: a human, the agent's wallet, or the card desk. */
export const OPEN_PHASES: Phase[] = ["awaiting_approval", "awaiting_payment", "paid", "issuing", "ready"];
