"use client";

import { CreditCard } from "@phosphor-icons/react";
import { AgentLogo } from "@/components/agent-logo";
import { MetalButton } from "@/components/metal-button";

const DEFAULT_STACK = ["claudecode", "codex", "grok", "muse", "cursor"];

/**
 * The Wallet402 card before there is one: a single card drawn at card proportions,
 * the agents it is for stacked on it, "Coming soon", and the button to apply.
 */
export function CardPreview({
  amount,
  onApply,
  applyHref,
  compact = false,
  brand,
  agentName = "Agent",
  cards = [],
}: {
  amount?: string;
  onApply?: () => void;
  applyHref?: string;
  compact?: boolean;
  brand?: string;
  agentName?: string;
  /** The agents this card is for: their logos stack on the card. */
  cards?: { brand?: string; name: string; amount: string }[];
}) {
  const width = compact ? 320 : 380;
  const stack = cards.length
    ? cards.slice(0, 5).map((c) => ({ brand: c.brand, name: c.name }))
    : brand
      ? [{ brand, name: agentName }]
      : DEFAULT_STACK.map((b) => ({ brand: b, name: b }));
  const shown = amount ?? cards[0]?.amount ?? "$20.00";

  return (
    <div className={`flex flex-col items-center ${compact ? "py-6" : "py-10"}`}>
      <div
        className="relative overflow-hidden rounded-[14px] border border-black/[0.16] bg-[linear-gradient(145deg,#f7f7f4_0%,#ecece8_46%,#dcdcd7_100%)] p-5 text-left shadow-[inset_0_1px_rgba(255,255,255,.95),0_28px_60px_-18px_rgba(24,24,27,.35),0_4px_12px_rgba(24,24,27,.10)]"
        style={{ width, aspectRatio: "1.586" }}
        aria-label={`Wallet402 card, ${shown}, coming soon`}
        role="img"
      >
        {/* sheen and grain, like the bento cards */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(255,255,255,0.85),transparent_55%)]" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-multiply"
          style={{ backgroundImage: "radial-gradient(circle,currentColor .6px,transparent .7px)", backgroundSize: "9px 9px" }}
        />

        <div className="relative flex h-full flex-col">
          <div className="flex items-start justify-between">
            <span className="text-[19px] font-semibold tracking-[-0.03em] text-ink">Wallet402</span>
            <span className="chip-accent px-2.5 py-0.5 text-[11px] font-semibold">Coming soon</span>
          </div>

          <div className="mt-auto">
            <div className="num text-[34px] font-medium leading-none tracking-[-0.055em] text-[#a4b000]">{shown}</div>
            <div className="mono mt-2 text-[13px] tracking-[0.12em] text-zinc-500">•••• •••• •••• 4242</div>
          </div>

          <div className="mt-3 flex items-end justify-between">
            <div className="flex items-center">
              {stack.map((s, i) => (
                <span key={i} className="relative" style={{ marginLeft: i === 0 ? 0 : -9, zIndex: stack.length - i }}>
                  <AgentLogo brand={s.brand} name={s.name} size={30} />
                </span>
              ))}
            </div>
            <span className="text-[22px] font-extrabold italic tracking-[-0.04em] text-ink/85">VISA</span>
          </div>
        </div>
      </div>

      <div className={compact ? "mt-6" : "mt-8"}>
        <MetalButton size="sm" href={applyHref} onClick={onApply} icon={<CreditCard size={16} weight="bold" />}>
          Apply for the card
        </MetalButton>
      </div>
    </div>
  );
}
