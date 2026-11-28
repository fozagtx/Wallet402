"use client";

import { AgentLogo } from "@/components/agent-logo";
import { CreditCard } from "@phosphor-icons/react";
import { MetalButton } from "@/components/metal-button";

/**
 * What a card will look like, before there is one: the bento-style card slipped
 * into a purse, marked "Coming soon", with the button to apply for it.
 */
export function CardPreview({
  amount = "$20.00",
  label = "Visa •••• 4242",
  onApply,
  applyHref,
  compact = false,
  brand,
  agentName = "Agent",
}: {
  amount?: string;
  label?: string;
  onApply?: () => void;
  applyHref?: string;
  compact?: boolean;
  brand?: string;
  agentName?: string;
}) {
  return (
    <div className={`flex flex-col items-center text-center ${compact ? "py-4" : "py-8"}`}>
      <div className="relative" style={{ width: compact ? 320 : 380, height: compact ? 270 : 320 }} aria-hidden>
        {/* the card, half out of the purse */}
        <div
          className="absolute left-1/2 top-0 w-[78%] -translate-x-1/2 -rotate-[4deg] rounded-[4px] border border-black/[0.16] bg-[linear-gradient(145deg,#f5f5f2_0%,#eaeae6_46%,#dededa_100%)] p-5 text-left shadow-[inset_0_1px_rgba(255,255,255,.9),0_18px_42px_rgba(24,24,27,.14)]"
          style={{ height: compact ? 184 : 216 }}
        >
          <div className="flex items-start justify-between text-zinc-500">
            <span className="mono text-[13px]">{label}</span>
            {brand ? (
              <AgentLogo brand={brand} name={agentName} size={34} />
            ) : (
              <span className="relative mt-0.5 size-6 rounded-full bg-zinc-500">
                <span className="absolute right-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-l-full bg-[#e7e7e3]" />
              </span>
            )}
          </div>
          <div className="num mt-2 text-[38px] font-medium tracking-[-0.055em] text-[#a4b000]">{amount}</div>
          <div className="mt-4 space-y-2.5">
            <div className="h-1 w-[42%] rounded-full bg-black/[0.08]" />
            <div className="h-1 w-[27%] rounded-full bg-black/[0.055]" />
          </div>
        </div>

        {/* the purse: ink leather pocket with a stitched seam and a clasp */}
        <div
          className="absolute inset-x-0 bottom-0 rounded-b-[34px] rounded-t-[16px] bg-[linear-gradient(170deg,#2a2240_0%,#1d1730_60%,#140f22_100%)] shadow-[inset_0_1px_rgba(255,255,255,.12),0_22px_40px_-12px_rgba(29,23,48,.55)]"
          style={{ height: compact ? 146 : 172 }}
        >
          <div className="absolute inset-[9px] rounded-b-[26px] rounded-t-[10px] border border-dashed border-white/20" />
          <div className="absolute left-1/2 top-4 h-7 w-12 -translate-x-1/2 rounded-full border border-white/25 bg-white/10" />
          <span className="chip-accent absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-1.5 text-[14px] font-semibold">Coming soon</span>
        </div>
      </div>

      <div className={compact ? "mt-4" : "mt-6"}>
        <MetalButton size="sm" href={applyHref} onClick={onApply} icon={<CreditCard size={16} weight="bold" />}>
          Apply for the card
        </MetalButton>
      </div>
    </div>
  );
}
