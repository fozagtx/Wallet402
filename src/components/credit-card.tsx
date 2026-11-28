"use client";

import { GlowBorderCard } from "@/components/ui/glow-border-card";
import { cn } from "@/lib/utils";

// The rim cycles through the brand colours and Solana's purple and green.
const GLOW = ["#f6a19a", "#c9b7f2", "#9945ff", "#14f195", "#ffcf8a", "#f6a19a", "#c9b7f2", "#9945ff", "#14f195", "#ffcf8a"];

/**
 * A Pennypay virtual Visa, drawn on Vengeance UI's GlowBorderCard. Only the last four
 * digits are ever shown. `live` animates the rim (a card waiting for its agent).
 */
export function CreditCard({
  last4,
  holder,
  amount,
  expiry,
  live = false,
  className,
}: {
  last4?: string | null;
  holder: string;
  amount: string;
  expiry?: string | null;
  live?: boolean;
  className?: string;
}) {
  return (
    <GlowBorderCard
      width="100%"
      aspectRatio="1.586"
      borderRadius="18px"
      gradientColors={GLOW}
      animationDuration={6}
      borderWidth="0.7em"
      blurAmount="0.4em"
      inset="-0.55em"
      paused={!live}
      role="img"
      aria-label={`Visa card${last4 ? ` ending ${last4}` : ""} for ${holder}, ${amount}`}
      className={cn("text-white shadow-[0_24px_50px_-26px_rgba(29,23,48,.85)] [container-type:inline-size]", className)}
      style={{ background: "linear-gradient(135deg, #2c2347 0%, #1d1730 55%, #110d1d 100%)", placeContent: "stretch" }}
    >
      <div className="flex h-full w-full flex-col justify-between p-1 text-left">
        <div className="flex items-start justify-between">
          <span className="text-[13px] font-semibold tracking-[-0.02em]">Pennypay</span>
          <span className="text-[14px] font-bold italic tracking-wide">VISA</span>
        </div>
        <span aria-hidden className="h-6 w-8 rounded-[5px] bg-[linear-gradient(135deg,#f3d9a4,#c9a45c)] opacity-90" />
        <div>
          <div className="mono text-[clamp(13px,4.2cqw,16px)] tracking-[0.14em]">•••• •••• •••• {last4 ?? "••••"}</div>
          <div className="mt-1.5 flex items-end justify-between gap-2 text-[11px] text-white/65">
            <span className="min-w-0 truncate">
              {holder}
              {expiry ? ` · ${expiry}` : ""}
            </span>
            <span className="num shrink-0 text-[14px] font-semibold text-white">{amount}</span>
          </div>
        </div>
      </div>
    </GlowBorderCard>
  );
}
