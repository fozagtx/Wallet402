"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { VoiceOrb } from "@/components/voice-orb";
import { SolanaLogo, UsdcLogo } from "@/components/brand-logos";

const MOTION = "(prefers-reduced-motion: reduce)";
const prefersReduced = () => window.matchMedia(MOTION).matches;
const subscribeMotion = (cb: () => void) => {
  const m = window.matchMedia(MOTION);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

// The hero's thought animation, labelled as an example. A spoken sentence forms in
// a thought cloud, its key words light up and fly into invoice fields, and the card
// gets stamped paid. Then it starts over. Reduced motion shows the finished card.

const SENTENCE = [
  { t: "“Invoice " },
  { t: "Acme", k: "client" },
  { t: " for the " },
  { t: "landing page", k: "work" },
  { t: ", " },
  { t: "eight hundred dollars", k: "amount" },
  { t: ", due in " },
  { t: "seven days", k: "due" },
  { t: ".”" },
] as const;

const FIELDS = [
  { k: "client", label: "Client", value: "Acme Inc.", note: "from acme.com" },
  { k: "work", label: "Work", value: "Landing page", note: "from acme.com/launch" },
  { k: "amount", label: "Total", value: "$800.00", note: "matches the job post" },
  { k: "due", label: "Due", value: "in 7 days", note: "you said" },
] as const;

// Phases: 0 thinking (typing), 1 words light up, 2..5 each field lands, 6 paid, 7 hold
const STEP_MS = [2600, 900, 550, 550, 550, 550, 1300, 1800];

export function ThoughtAnimation() {
  const [tick, setTick] = useState(0);
  const reduced = useSyncExternalStore(subscribeMotion, prefersReduced, () => false);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setTick((p) => (p + 1) % STEP_MS.length), STEP_MS[tick]);
    return () => clearTimeout(t);
  }, [tick, reduced]);
  const phase = reduced ? 7 : tick;

  const landed = (i: number) => phase >= 2 + i;
  const lit = phase >= 1;

  return (
    <div className="relative mx-auto w-full max-w-[560px]" aria-label="Example: a spoken invoice becomes a paid invoice">
      {/* the speaker: voice animation, with the thought coming out of it */}
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="shrink-0">
          <VoiceOrb demo size={84} />
        </div>
      <div className="puff relative min-w-0 flex-1 rounded-[32px] bg-surface/80 px-5 py-4 text-left shadow-[0_20px_50px_-30px_rgba(29,23,48,.5)] backdrop-blur">
        <p
          key={phase === 0 ? "typing" : "done"}
          className="text-[clamp(16px,1.9vw,19px)] font-medium leading-snug tracking-[-0.01em] text-ink"
          style={phase === 0 && !reduced ? { animation: "think-type 2.3s steps(60, end) both" } : undefined}
        >
          {SENTENCE.map((w, i) => (
            <span
              key={i}
              className={"k" in w && lit ? "rounded-md bg-[var(--glow-1)]/70 px-0.5 transition-colors duration-300" : "transition-colors duration-300"}
            >
              {w.t}
            </span>
          ))}
        </p>
        <span className="absolute -left-3 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-surface/80" />
        <span className="absolute -left-6 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-surface/80" />
      </div>

      </div>

      {/* invoice card */}
      <div className="relative mx-auto mt-6 w-[86%] rounded-2xl border border-line bg-surface p-4 text-left shadow-[0_30px_60px_-40px_rgba(29,23,48,.6)]">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] font-medium text-muted">Invoice INV-0042</span>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">Pay in <UsdcLogo size={14} /> USDC <SolanaLogo size={14} /></span>
        </div>
        <dl className="mt-2">
          {FIELDS.map((f, i) => (
            <div key={f.k} className="grid min-h-[52px] grid-cols-[72px_1fr] items-center gap-3 border-b border-dashed border-line py-2 last:border-0">
              <dt className="text-[13px] text-muted">{f.label}</dt>
              <dd className="flex flex-col items-end overflow-hidden text-right">
                {landed(i) ? (
                  <span className="flex flex-col items-end" style={reduced ? undefined : { animation: "land 380ms cubic-bezier(.2,.8,.2,1) both" }}>
                    <span className="num text-[15px] font-medium leading-tight text-ink">{f.value}</span>
                    <span className="mt-0.5 text-[11px] leading-tight text-muted">{f.note}</span>
                  </span>
                ) : (
                  <span className="h-3 w-24 rounded bg-sunk" />
                )}
              </dd>
            </div>
          ))}
        </dl>
        {phase >= 6 ? (
          <span
            className="absolute -right-2 -top-4 rounded-lg border-2 border-ok bg-surface px-2.5 py-1 text-sm font-semibold uppercase tracking-[0.12em] text-ok"
            style={reduced ? { transform: "rotate(-8deg)" } : { animation: "stamp 420ms cubic-bezier(.2,.8,.2,1) both" }}
          >
            Paid
          </span>
        ) : null}
      </div>
    </div>
  );
}
