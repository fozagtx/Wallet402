"use client";

import Link from "next/link";

/**
 * What a card will look like, before there is one: the bento-style card slipped
 * into a purse, marked "Coming soon", with the button to apply for it.
 */
export function CardPreview({
  amount = "$20.00",
  label = "Visa •••• 4242",
  onApply,
  applyHref,
  note = "Each agent gets its own Visa card, made for exactly what it pays.",
  compact = false,
}: {
  amount?: string;
  label?: string;
  onApply?: () => void;
  applyHref?: string;
  note?: string;
  compact?: boolean;
}) {
  const button = "inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85";
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "py-4" : "py-8"}`}>
      <div className="relative" style={{ width: compact ? 230 : 280, height: compact ? 190 : 230 }} aria-hidden>
        {/* the card, half out of the purse */}
        <div
          className="absolute left-1/2 top-0 w-[78%] -translate-x-1/2 -rotate-[4deg] rounded-[10px] border border-black/[0.16] bg-[linear-gradient(145deg,#f5f5f2_0%,#eaeae6_46%,#dededa_100%)] p-3.5 text-left shadow-[inset_0_1px_rgba(255,255,255,.9),0_18px_42px_rgba(24,24,27,.14)]"
          style={{ height: compact ? 130 : 156 }}
        >
          <div className="flex items-start justify-between text-zinc-500">
            <span className="mono text-[11px]">{label}</span>
            <span className="relative mt-0.5 size-4 rounded-full bg-zinc-500">
              <span className="absolute right-0 top-1/2 h-2 w-2 -translate-y-1/2 rounded-l-full bg-[#e7e7e3]" />
            </span>
          </div>
          <div className="num mt-1.5 text-[26px] font-medium tracking-[-0.055em] text-[#a4b000]">{amount}</div>
          <div className="mt-3 space-y-2">
            <div className="h-1 w-[42%] rounded-full bg-black/[0.08]" />
            <div className="h-1 w-[27%] rounded-full bg-black/[0.055]" />
          </div>
        </div>

        {/* the purse: ink leather pocket with a stitched seam and a clasp */}
        <div
          className="absolute inset-x-0 bottom-0 rounded-b-[28px] rounded-t-[14px] bg-[linear-gradient(170deg,#2a2240_0%,#1d1730_60%,#140f22_100%)] shadow-[inset_0_1px_rgba(255,255,255,.12),0_22px_40px_-12px_rgba(29,23,48,.55)]"
          style={{ height: compact ? 104 : 124 }}
        >
          <div className="absolute inset-[7px] rounded-b-[22px] rounded-t-[10px] border border-dashed border-white/20" />
          <div className="absolute left-1/2 top-3 h-5 w-9 -translate-x-1/2 rounded-full border border-white/25 bg-white/10" />
          <span className="chip-accent absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1 text-[12px] font-semibold">Coming soon</span>
        </div>
      </div>

      <p className={`bento-title ${compact ? "mt-4 text-[17px]" : "mt-6 text-[20px]"}`}>Your agents’ cards will live here</p>
      <p className="mt-1.5 max-w-sm text-[13px] text-muted">{note}</p>
      <div className="mt-4">
        {applyHref ? (
          <Link href={applyHref} className={button}>
            Apply for the card
          </Link>
        ) : (
          <button type="button" onClick={onApply} className={button}>
            Apply for the card
          </button>
        )}
      </div>
    </div>
  );
}
