import "server-only";
import { audit } from "@/lib/audit";
import { MAX_ORDER_CENTS, MIN_ORDER_CENTS, PAY_WINDOW_S, USDC_MINT } from "@/lib/config";
import { db } from "@/lib/db/server";
import { Invalid } from "@/lib/http";
import { centsToBase, fmtUsd, parseUsd } from "@/lib/money";
import { readTransfer } from "@/lib/solana/server";
import { paymentHeader, paymentRequired, paymentResponseHeader, requirement, settle, X402Error } from "@/lib/x402";
import { refusal, type Breach } from "./policy";
import { emitOrderEvents, orderForAgent, originOf, type AgentContext, type OrderRow } from "./server";

const agentActor = (ctx: AgentContext) => ({ type: "agent" as const, id: ctx.agent.id });
const orderTarget = (o: { id: string }) => ({ type: "order", id: o.id });

/** Reads the amount an agent asked for: amount_usd ("5.00"), amount (5) or amount_cents (500). */
export function orderAmount(body: Record<string, unknown>): number {
  const cents =
    body.amount_cents !== undefined
      ? Number.isSafeInteger(body.amount_cents) && (body.amount_cents as number) > 0
        ? (body.amount_cents as number)
        : null
      : parseUsd(body.amount_usd ?? body.amount);
  if (cents === null) throw new Invalid("Send the card value as amount_usd, e.g. \"5.00\".", "bad_amount");
  if (cents < MIN_ORDER_CENTS || cents > MAX_ORDER_CENTS) {
    throw new Invalid(`A card can be ${fmtUsd(MIN_ORDER_CENTS)} to ${fmtUsd(MAX_ORDER_CENTS)}.`, "bad_amount");
  }
  return cents;
}

/**
 * The order policy engine at the API boundary. Every check (suspended, per-order,
 * 24 hours, lifetime, approval threshold) runs in one locked SQL call, so the answer
 * is current to the moment: a suspended agent is refused on its very next request.
 */
export async function createOrder(req: Request, ctx: AgentContext, body: Record<string, unknown>) {
  const amount = orderAmount(body);
  const purpose = typeof body.purpose === "string" ? body.purpose.trim().slice(0, 200) : "";
  const idem = req.headers.get("idempotency-key")?.trim().slice(0, 100) || null;
  const payTo = ctx.operator.payout_wallet;
  if (!payTo) throw new Invalid("The operator hasn't set a Solana wallet for card payments yet.", "operator_not_ready", 503);

  const r = await db().rpc("create_card_order", {
    p_agent: ctx.agent.id,
    p_amount: amount,
    p_purpose: purpose,
    p_idem: idem,
    p_pay_to: payTo,
    p_window_s: PAY_WINDOW_S,
  });
  if (r.error) throw new Error(r.error.message);
  const out = r.data as { order?: OrderRow; replayed?: boolean } & Partial<Breach>;
  if (out.error) {
    const why = refusal(out as Breach);
    await audit(req, ctx.agent.owner_id, agentActor(ctx), "order.refused", { type: "agent", id: ctx.agent.id }, { amount_cents: amount, purpose, reason: why.code });
    throw new Invalid(why.message, why.code, why.status);
  }
  const order = out.order!;
  if (!out.replayed) {
    await audit(req, ctx.agent.owner_id, agentActor(ctx), "order.created", orderTarget(order), { amount_cents: amount, purpose, phase: order.phase });
    emitOrderEvents([{ event: "order.created", order }], ctx.agent.id, originOf(req));
  }
  return { order, replayed: !!out.replayed };
}

/** The agent's own order, or 404. Closes the payment window first if it ran out. */
export async function agentOrder(ctx: AgentContext, id: string): Promise<OrderRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Invalid("Order not found.", "not_found", 404);
  let res = await db().from("card_orders").select("*").eq("id", id).eq("agent_id", ctx.agent.id).maybeSingle();
  if (res.data?.phase === "awaiting_payment" && Date.parse(res.data.expires_at) <= Date.now()) {
    await db().rpc("expire_orders", { p_owner: null, p_agent: ctx.agent.id });
    res = await db().from("card_orders").select("*").eq("id", id).eq("agent_id", ctx.agent.id).maybeSingle();
  }
  if (res.error) throw new Error(res.error.message);
  if (!res.data) throw new Invalid("Order not found.", "not_found", 404);
  return res.data as OrderRow;
}

/**
 * x402 on an order. Without a payment header: 402 with the requirement (exact USDC
 * to the operator's pay-to, on Solana devnet). With PAYMENT-SIGNATURE: checked (amount,
 * destination, and that the agent's own wallet signed it), settled by the facilitator,
 * read back from the chain, then the order is paid and the card desk is told.
 */
export async function payOrder(req: Request, ctx: AgentContext, id: string): Promise<Response> {
  const origin = originOf(req);
  const order = await agentOrder(ctx, id);
  if (["paid", "issuing", "ready", "delivered"].includes(order.phase)) return Response.json({ order: orderForAgent(order, origin) });
  if (order.phase === "expired") throw new Invalid("This order's payment window closed. Place a new order.", "expired", 410);
  if (order.phase !== "awaiting_payment") {
    const why = refusal({ error: "not_awaiting_payment", phase: order.phase });
    throw new Invalid(why.message, why.code, why.status);
  }
  if (ctx.agent.status !== "active") throw new Invalid(refusal({ error: "agent_suspended" }).message, "agent_suspended", 403);
  if (!ctx.agent.wallet_address || !order.pay_to) throw new Invalid("The agent has no wallet on file. Pair it again.", "no_wallet", 409);

  const amount = centsToBase(order.amount_cents);
  const resource = { url: `${origin}/api/v1/cards/${order.id}/pay`, description: `Wallet402 card, ${fmtUsd(order.amount_cents)}`, mimeType: "application/json" };
  const reqmt = await requirement(order.pay_to, amount, `wallet402:${order.memo}`);
  const header = paymentHeader(req);
  if (!header) return paymentRequired(resource, [reqmt]);

  let settled;
  try {
    settled = await settle(header, reqmt, { payer: ctx.agent.wallet_address });
  } catch (e) {
    if (e instanceof X402Error) return paymentRequired(resource, [reqmt], `${e.reason}: ${e.message}`);
    throw e;
  }

  // The facilitator says it landed; read it back ourselves before calling it paid.
  const chain = await readTransfer(settled.signature, USDC_MINT, order.pay_to, 6);
  if (chain.state === "failed") return paymentRequired(resource, [reqmt], `transaction_failed: ${chain.reason}`);
  if (chain.state === "ok" && chain.amount !== amount) {
    return paymentRequired(resource, [reqmt], `amount_mismatch: ${chain.amount} base units reached the pay-to, the order is for ${amount}.`);
  }

  const r = await db().rpc("mark_order_paid", { p_order: order.id, p_tx: settled.signature, p_payer: settled.payer ?? ctx.agent.wallet_address });
  if (r.error) {
    if (r.error.code === "23505") throw new Invalid("That transaction already paid another order.", "duplicate_tx", 409);
    throw new Error(r.error.message);
  }
  const out = r.data as { order?: OrderRow; duplicate?: boolean } & Partial<Breach>;
  if (out.error) throw new Invalid(refusal(out as Breach).message, out.error, 409);
  const paid = out.order!;
  if (!out.duplicate) {
    await audit(req, ctx.agent.owner_id, agentActor(ctx), paid.phase === "paid" ? "order.paid" : "order.paid_late", orderTarget(paid), {
      tx_ref: settled.signature,
      amount_cents: paid.amount_cents,
      on_chain: chain.state,
    });
    emitOrderEvents([{ event: paid.phase === "paid" ? "order.paid" : "order.failed", order: paid }], ctx.agent.id, origin);
  }
  const ph = paymentResponseHeader(settled);
  return Response.json({ order: orderForAgent(paid, origin) }, { headers: { "PAYMENT-RESPONSE": ph, "X-PAYMENT-RESPONSE": ph } });
}
