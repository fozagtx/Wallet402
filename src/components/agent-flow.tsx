"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SolanaLogo, UsdcLogo } from "@/components/brand-logos";

const MOTION = "(prefers-reduced-motion: reduce)";
const prefersReduced = () => window.matchMedia(MOTION).matches;
const subscribeMotion = (cb: () => void) => {
  const m = window.matchMedia(MOTION);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

// The hero, labelled as an example: one agent buys a $5 card. Each line of the exchange
// lands in turn, then the card appears. Reduced motion shows the finished state.

const LINES = [
  { dir: "$", text: 'agent.buyCard({ amount: "5.00" })', note: "" },
  { dir: "→", text: "POST /api/v1/cards", note: "policy ✓  $5 of $25 per card" },
  { dir: "←", text: "402 Payment Required", note: "5.00 USDC · Solana" },
  { dir: "→", text: "PAYMENT-SIGNATURE", note: "signed by the agent's own wallet" },
  { dir: "✓", text: "paid on Solana", note: "no custody, no fee" },
  { dir: "✓", text: "Visa issued by Pollar", note: "sealed to the agent" },
] as const;

const STEP_MS = [1300, 900, 900, 900, 800, 900, 2600];

export function AgentFlow() {
  const [tick, setTick] = useState(0);
  const reduced = useSyncExternalStore(subscribeMotion, prefersReduced, () => false);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setTick((p) => (p + 1) % STEP_MS.length), STEP_MS[tick]);
    return () => clearTimeout(t);
  }, [tick, reduced]);
  const shown = reduced ? LINES.length : Math.min(tick + 1, LINES.length);
  const card = reduced || tick >= LINES.length;

  return (
    <div className="relative mx-auto mb-16 w-full max-w-[540px]" aria-label="Example: an agent pays 5 USDC on Solana and receives a virtual Visa card">
      <p className="mb-2.5 flex items-center gap-1.5 text-[12px] text-muted">
        Example · paid in <UsdcLogo size={13} /> USDC on <SolanaLogo size={13} /> Solana devnet
      </p>
      <div className="overflow-hidden rounded-[22px] bg-zinc-950 shadow-[0_30px_70px_-35px_rgba(29,23,48,.8)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <span className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2.5 w-2.5 rounded-full bg-white/15" />
            ))}
          </span>
          <span className="mono text-[11px] text-white/45">travel-booker · OWS wallet 7xKp…3fQ</span>
        </div>
        <ol className="mono min-h-[380px] space-y-2 sm:min-h-[300px] px-4 py-4 text-[12.5px] leading-snug sm:text-[13px]">
          {LINES.slice(0, shown).map((l, i) => (
            <li key={l.text} className="flex gap-3" style={reduced || i < shown - 1 ? undefined : { animation: "land 380ms cubic-bezier(.2,.8,.2,1) both" }}>
              <span className={l.dir === "✓" ? "text-[#edff00]" : l.dir === "←" ? "text-[var(--glow-2)]" : "text-white/45"}>{l.dir}</span>
              <span className="min-w-0">
                <span className="text-white/90">{l.text}</span>
                {l.note ? <span className="block text-white/45 sm:ml-2 sm:inline">{l.note}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* the card */}
      <div
        className={`absolute -bottom-20 -right-2 w-[64%] max-w-[300px] transition-all duration-500 ease-out sm:-right-8 ${card ? "translate-y-0 rotate-[-4deg] opacity-100" : "translate-y-6 rotate-0 opacity-0"}`}
        aria-hidden={!card}
      >
        <div className="aspect-[1.586] rounded-[18px] bg-[linear-gradient(135deg,#ffcf8a_0%,#f6a19a_45%,#c9b7f2_100%)] p-4 text-ink shadow-[0_24px_50px_-24px_rgba(29,23,48,.7)]">
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="text-[13px] font-semibold tracking-[-0.02em]">Wallet402</span>
              <span className="text-[12px] font-semibold italic tracking-wide">VISA</span>
            </div>
            <div>
              <div className="mono text-[clamp(13px,2.4vw,16px)] tracking-[0.12em]">•••• •••• •••• 8817</div>
              <div className="mt-1.5 flex items-end justify-between text-[11px]">
                <span>travel-booker · 11/29</span>
                <span className="num font-semibold">$5.00</span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
