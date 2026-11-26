"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SolanaLogo, UsdcLogo } from "@/components/brand-logos";
import { VoiceOrb } from "@/components/voice-orb";

// The "sell what you know" animation, mirroring the hero. You say what to make,
// your past work gets read, the product assembles section by section with its
// sources, it's listed, then a person and an AI agent each buy it. Then it loops.

const MOTION = "(prefers-reduced-motion: reduce)";
const prefersReduced = () => window.matchMedia(MOTION).matches;
const subscribeMotion = (cb: () => void) => {
  const m = window.matchMedia(MOTION);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

const SAY = [
  { t: "“Turn my " },
  { t: "landing page process", k: 1 },
  { t: " into a " },
  { t: "checklist", k: 1 },
  { t: ", " },
  { t: "twenty-five dollars", k: 1 },
  { t: ".”" },
];

const SOURCES = ["github.com/you/site", "dribbble.com/you", "you.dev/case-study"];

const SECTIONS = [
  { h: "Structure the hero first", src: "you.dev/case-study" },
  { h: "Ship the copy before the colours", src: "github.com/you/site" },
  { h: "Test on a phone at 390px", src: "dribbble.com/you" },
];

// phase: 0 say · 1 words lit · 2-4 sources read · 5-7 sections · 8 listed · 9 human buys · 10 agent buys · 11 hold
const STEP_MS = [2400, 700, 500, 500, 500, 550, 550, 550, 900, 1100, 1300, 2200];
const FINAL = 11;

export function ProductAnimation() {
  const [tick, setTick] = useState(0);
  const [visible, setVisible] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const reduced = useSyncExternalStore(subscribeMotion, prefersReduced, () => false);
  // Play only while on screen, and start from the top each time it comes into view.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      if (!e.isIntersecting) setTick(0);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (reduced || !visible) return;
    const t = setTimeout(() => setTick((p) => (p + 1) % STEP_MS.length), STEP_MS[tick]);
    return () => clearTimeout(t);
  }, [tick, reduced, visible]);
  const phase = reduced ? FINAL : tick;
  const land = reduced ? undefined : { animation: "land 380ms cubic-bezier(.2,.8,.2,1) both" };

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[560px]" aria-label="Example: a spoken idea becomes a product people and AI agents buy">
      {/* speaker + what they said */}
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="shrink-0">
          <VoiceOrb demo size={72} />
        </div>
        <div className="puff relative min-w-0 flex-1 rounded-[28px] bg-surface/85 px-5 py-3.5 shadow-[0_20px_50px_-30px_rgba(29,23,48,.5)] backdrop-blur">
          <p
            key={phase === 0 ? "typing" : "done"}
            className="text-[clamp(15px,1.7vw,18px)] font-medium leading-snug tracking-[-0.01em] text-ink"
            style={phase === 0 && !reduced ? { animation: "think-type 2.1s steps(60, end) both" } : undefined}
          >
            {SAY.map((w, i) => (
              <span key={i} className={"k" in w && phase >= 1 ? "rounded-md bg-[var(--glow-1)]/70 px-0.5 transition-colors duration-300" : "transition-colors duration-300"}>
                {w.t}
              </span>
            ))}
          </p>
          <span className="absolute -left-3 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-surface/85" />
          <span className="absolute -left-6 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-surface/85" />
        </div>
      </div>

      {/* past work being read */}
      <div className="mt-4 flex flex-wrap justify-center gap-1.5">
        {SOURCES.map((s, i) => {
          const read = phase >= 2 + i;
          return (
            <span
              key={s}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors duration-300 ${
                read ? "border-ok/30 bg-ok/10 text-ok" : "border-line bg-surface/70 text-muted"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${read ? "bg-ok" : "bg-muted/40"}`} />
              {s}
            </span>
          );
        })}
      </div>

      {/* the product */}
      <div className="relative mx-auto mt-4 w-[92%] rounded-2xl border border-line bg-surface p-4 text-left shadow-[0_30px_60px_-40px_rgba(29,23,48,.6)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[12px] font-medium text-muted">Checklist</div>
            <div className="text-[16px] font-semibold tracking-[-0.02em]">Landing page checklist</div>
          </div>
          <div className="flex flex-col items-end">
            <span className="num text-[16px] font-semibold">$25.00</span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted">
              <UsdcLogo size={12} /> USDC <SolanaLogo size={12} />
            </span>
          </div>
        </div>
        <ol className="mt-3">
          {SECTIONS.map((sec, i) => (
            <li key={sec.h} className="flex min-h-[44px] items-center justify-between gap-3 border-t border-dashed border-line py-2">
              {phase >= 5 + i ? (
                <span className="flex w-full items-center justify-between gap-3" style={land}>
                  <span className="text-[14px] font-medium">
                    <span className="mr-2 text-muted">{i + 1}</span>
                    {sec.h}
                  </span>
                  <span className="hidden shrink-0 rounded-full bg-sunk px-2 py-0.5 text-[10.5px] text-muted sm:inline">from {sec.src}</span>
                </span>
              ) : (
                <span className="h-3 w-2/3 rounded bg-sunk" />
              )}
            </li>
          ))}
        </ol>
        {phase >= 8 ? (
          <span
            className="absolute -right-2 -top-3 rounded-full bg-ink px-3 py-1 text-[12px] font-semibold text-surface"
            style={reduced ? undefined : { animation: "land 380ms cubic-bezier(.2,.8,.2,1) both" }}
          >
            Listed
          </span>
        ) : null}
      </div>

      {/* buyers */}
      <div className="mx-auto mt-3 flex w-[92%] flex-col gap-2">
        {phase >= 9 ? (
          <Sale who="A person bought it" via="paid with a link" icon="person" style={land} />
        ) : (
          <span className="h-[46px]" />
        )}
        {phase >= 10 ? (
          <Sale who="An AI agent bought it" via="paid over x402" icon="agent" style={land} />
        ) : (
          <span className="h-[46px]" />
        )}
      </div>
    </div>
  );
}

function Sale({ who, via, icon, style }: { who: string; via: string; icon: "person" | "agent"; style?: React.CSSProperties }) {
  return (
    <div className="flex h-[46px] items-center justify-between gap-3 rounded-xl border border-line bg-surface/90 px-3 shadow-[0_12px_30px_-24px_rgba(29,23,48,.6)]" style={style}>
      <span className="flex items-center gap-2.5">
        <span className={`grid h-7 w-7 place-items-center rounded-full ${icon === "agent" ? "bg-ink text-surface" : "bg-[var(--glow-1)] text-ink"}`}>
          {icon === "agent" ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect x="4" y="8" width="16" height="12" rx="3" />
              <path d="M12 4v4M9 13h.01M15 13h.01M9 17h6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
            </svg>
          )}
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-[13px] font-medium">{who}</span>
          <span className="text-[11px] text-muted">{via}</span>
        </span>
      </span>
      <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ok">
        +$25 <UsdcLogo size={13} />
      </span>
    </div>
  );
}
