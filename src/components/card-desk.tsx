"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { usePollar } from "@pollar/react";
import { ApiError, useApi, useInterval, useOwnerEvents } from "@/lib/client";
import { fmtUsd } from "@/lib/money";
import { seal, type CardSecret } from "@/lib/seal";
import type { Order } from "@/lib/types";

// The card desk. While the operator is signed in with a dashboard tab open, every paid
// order is issued here: a new virtual Visa from the operator's own Pollar card account,
// limited to the order's value, revealed on this device and sealed to the agent's key.
// Pennypay's server never sees the card number; Pollar's session never leaves the browser.

type Claim = {
  order: { id: string; amount_cents: number; agent_id: string; attempts: number };
  agent: { id: string; name: string; seal_public_key: string | null };
  issuer: "pollar" | "demo";
  limit: { amount: number; frequency: string };
};

export type DeskState = { state: "idle" | "working" | "error"; message: string; issued: number; at: number };

let desk: DeskState = { state: "idle", message: "Waiting for paid orders", issued: 0, at: 0 };
const deskListeners = new Set<() => void>();
const setDesk = (next: Partial<DeskState>) => {
  desk = { ...desk, ...next, at: Date.now() };
  deskListeners.forEach((l) => l());
};

export function useDeskState() {
  return useSyncExternalStore(
    (cb) => {
      deskListeners.add(cb);
      return () => deskListeners.delete(cb);
    },
    () => desk,
    () => desk,
  );
}

/** A labelled test card for demo mode: the well-known Visa test number, never a real card. */
function demoCard(): CardSecret {
  const d = new Date();
  const cvc = String(100 + (crypto.getRandomValues(new Uint16Array(1))[0] % 900));
  return { number: "4242424242424242", cvc, exp_month: String(d.getMonth() + 1).padStart(2, "0"), exp_year: String(d.getFullYear() + 3) };
}

const RETRY_AFTER_MS = 30_000;

export function CardDesk() {
  const { call, isAuthenticated } = useApi();
  const pollar = usePollar();
  const queue = useRef<string[]>([]);
  const lastTry = useRef(new Map<string, number>());
  const busy = useRef(false);

  const issueOne = useCallback(
    async (id: string) => {
      let claim: Claim;
      try {
        claim = await call<Claim>(`/api/orders/${id}/claim`, {});
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) return; // another tab has it, or it's done
        throw e;
      }
      const who = claim.agent.name;
      setDesk({ state: "working", message: `Issuing a ${fmtUsd(claim.order.amount_cents)} card for ${who}` });
      try {
        if (!claim.agent.seal_public_key) throw new Error(`${who} has no card key. Pair the agent again.`);
        let secret: CardSecret;
        let cardRef: string | null = null;
        if (claim.issuer === "demo") {
          secret = demoCard();
        } else {
          const client = pollar.getClient();
          const providers = await client.getCardProviders();
          if (!providers.length) {
            throw new Error("Pollar Cards isn't enabled for this app yet. Turn it on in the Pollar dashboard, or switch to test cards on the Cards page.");
          }
          const card = await client.issueCard({ nickname: `${who.slice(0, 20)} #${id.slice(0, 6)}`, limit: claim.limit });
          cardRef = card.id;
          const s = await client.revealCardSecrets(card.id);
          secret = { number: s.pan, cvc: s.cvc, exp_month: (s.expMonth ?? card.expMonth ?? "").padStart(2, "0"), exp_year: s.expYear ?? card.expYear ?? "" };
        }
        const sealed = await seal(claim.agent.seal_public_key, secret, id);
        const last4 = secret.number.slice(-4);
        await call(`/api/orders/${id}/issued`, { issuer: claim.issuer, card_ref: cardRef, last4, exp_month: secret.exp_month, exp_year: secret.exp_year, sealed });
        setDesk({ state: "idle", message: `Issued •••• ${last4} to ${who}`, issued: desk.issued + 1 });
      } catch (e) {
        const msg = (e as Error).message || "The card couldn't be issued.";
        await call(`/api/orders/${id}/failed`, { error: msg }).catch(() => undefined);
        setDesk({ state: "error", message: msg });
      }
    },
    [call, pollar],
  );

  const drain = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      while (queue.current.length) {
        const id = queue.current.shift()!;
        lastTry.current.set(id, Date.now());
        await issueOne(id).catch((e) => setDesk({ state: "error", message: (e as Error).message }));
      }
    } finally {
      busy.current = false;
    }
  }, [issueOne]);

  const enqueue = useCallback(
    (ids: string[]) => {
      for (const id of ids) {
        const t = lastTry.current.get(id);
        if (queue.current.includes(id) || (t && Date.now() - t < RETRY_AFTER_MS)) continue;
        queue.current.push(id);
      }
      void drain();
    },
    [drain],
  );

  // Catch up on paid orders, then keep a slow sweep as a safety net for missed events.
  const sweep = useCallback(() => {
    call<{ orders: Order[] }>("/api/orders?phase=paid&limit=20").then(
      (r) => enqueue(r.orders.map((o) => o.id).reverse()),
      () => undefined,
    );
  }, [call, enqueue]);
  useEffect(() => {
    if (isAuthenticated) sweep();
  }, [isAuthenticated, sweep]);
  useInterval(sweep, 15_000);
  useOwnerEvents((e) => {
    if (e.event === "order" && e.payload.phase === "paid" && typeof e.payload.id === "string") enqueue([e.payload.id]);
  });

  return null;
}
