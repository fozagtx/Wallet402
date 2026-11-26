"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { SolanaLogo, UsdcLogo } from "@/components/brand-logos";

// The hero animation: an AI agent asks for a gated post, gets HTTP 402, pays per
// read in USDC, and the writer's earnings tick up. A person unlocks it too. Loops.

const MOTION = "(prefers-reduced-motion: reduce)";
const prefersReduced = () => window.matchMedia(MOTION).matches;
const subscribeMotion = (cb: () => void) => {
  const m = window.matchMedia(MOTION);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

const LINES = [
  { dir: "→", text: "GET /p/next-build-time", who: "AI agent" },
  { dir: "←", text: "402 Payment Required · 0.05 USDC" },
  { dir: "→", text: "PAYMENT-SIGNATURE ✓" },
  { dir: "←", text: "200 OK · full post (2,140 words)" },
];

const SALES = [
  { who: "An AI agent", via: "x402" },
  { who: "A reader", via: "link" },
  { who: "An AI agent", via: "x402" },
];

// phase: 0-3 request lines, 4-6 sales land, 7 hold
const STEP_MS = [900, 900, 800, 900, 900, 900, 900, 2200];
const BASE_CENTS = 1235;

export function ReadAnimation() {
  const [tick, setTick] = useState(0);
  const reduced = useSyncExternalStore(subscribeMotion, prefersReduced, () => false);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setTick((p) => (p + 1) % STEP_MS.length), STEP_MS[tick]);
    return () => clearTimeout(t);
  }, [tick, reduced]);
  const phase = reduced ? 7 : tick;
  const land = reduced ? undefined : { animation: "land 380ms cubic-bezier(.2,.8,.2,1) both" };
  const salesShown = Math.max(0, Math.min(SALES.length, phase - 3));
  const earned = BASE_CENTS + salesShown * 5;

  return (
    <div className="relative mx-auto w-full max-w-[540px]" aria-label="Example: an AI agent pays per read for a writer's post">
      {/* the post */}
      <div className="surface p-5 text-left">
        <div className="text-[12px] text-muted">you.dev · Example</div>
        <div className="mt-1 text-[19px] font-semibold leading-snug tracking-[-0.02em]">How I cut our Next.js build time in half</div>
        <p className="mt-2 text-[14px] leading-relaxed text-ink/70">Our CI took 14 minutes per push. Three changes got it to six, and none of them were the ones the docs suggest first…</p>
        <div className="mt-3 flex items-center gap-2 border-t border-dashed border-line pt-3 text-[12px] text-muted">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          The rest is gated · $0.05 per read
        </div>
      </div>

      {/* the agent's request */}
      <div className="mono mx-auto mt-3 w-[94%] rounded-[12px] bg-ink p-3.5 text-[12px] leading-relaxed text-surface/90 shadow-[0_20px_40px_-25px_rgba(29,23,48,.6)]">
        {LINES.map((l, i) => (
          <div key={i} className="flex min-h-[20px] gap-2" style={phase >= i ? land : { opacity: 0 }}>
            <span className={l.dir === "←" ? "text-[#edff00]" : "text-surface/60"}>{l.dir}</span>
            <span>{l.text}</span>
            {l.who ? <span className="ml-auto text-surface/50">{l.who}</span> : null}
          </div>
        ))}
      </div>

      {/* the writer's earnings */}
      <div className="surface mx-auto mt-3 w-[94%] p-4 text-left">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] text-muted">Earned this week</span>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
            <UsdcLogo size={12} /> USDC <SolanaLogo size={12} />
          </span>
        </div>
        <div key={earned} className="num mt-0.5 text-[26px] font-semibold tracking-tight" style={land}>
          ${(earned / 100).toFixed(2)}
        </div>
        <ul className="mt-2 flex flex-col gap-1.5">
          {SALES.map((s, i) => (
            <li key={i} className="flex h-[30px] items-center justify-between rounded-lg bg-paper/70 px-3 text-[12.5px]" style={i < salesShown ? land : { opacity: 0 }}>
              <span>
                <span className="font-medium">{s.who}</span> <span className="text-muted">read it · paid {s.via === "x402" ? "over x402" : "with a link"}</span>
              </span>
              <span className="rounded-full bg-[#edff00] px-2 py-0.5 text-[10.5px] font-semibold text-black">+$0.05</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
