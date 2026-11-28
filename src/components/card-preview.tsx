"use client";

import { CreditCard } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { AgentLogo } from "@/components/agent-logo";
import { MetalButton } from "@/components/metal-button";

const DEFAULT_STACK = ["claudecode", "codex", "grok", "muse", "cursor"];

// 4×4 ordered-dither (Bayer) tile as an SVG: one dark pixel per threshold step.
// Repeated and masked by a gradient, it reads as a printed, dithered tone across the card.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const ditherTile = (level: number) =>
  `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8' shape-rendering='crispEdges'>${BAYER.map((t, i) =>
      t < level ? `<rect x='${(i % 4) * 2}' y='${Math.floor(i / 4) * 2}' width='2' height='2' fill='#1d1730'/>` : "",
    ).join("")}</svg>`,
  )}")`;

/**
 * The Wallet402 card before there is one, drawn like the real thing: chip, contactless mark,
 * embossed number, a dithered print texture, a sheen, and a slight tilt that follows the pointer.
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
  const width = compact ? 400 : 460;
  const stack = cards.length
    ? cards.slice(0, 5).map((c) => ({ brand: c.brand, name: c.name }))
    : brand
      ? [{ brand, name: agentName }]
      : DEFAULT_STACK.map((b) => ({ brand: b, name: b }));
  const shown = amount ?? cards[0]?.amount ?? "$20.00";

  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0, gx: 30, gy: 0 });
  const onMove = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setTilt({ x: (0.5 - py) * 9, y: (px - 0.5) * 12, gx: px * 100, gy: py * 100 });
  };
  const emboss = { textShadow: "0 1px 0 rgba(255,255,255,.85), 0 -1px 0 rgba(0,0,0,.18)" };

  return (
    <div className={`flex flex-col items-center ${compact ? "py-6" : "py-10"}`} style={{ perspective: 1100 }}>
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={() => setTilt({ x: 0, y: 0, gx: 30, gy: 0 })}
        className="relative max-w-full overflow-hidden rounded-[14px] border border-black/[0.18] bg-[linear-gradient(140deg,#fbfbf8_0%,#ececE7_38%,#d9d9d3_72%,#cfcfc8_100%)] text-left shadow-[inset_0_1px_rgba(255,255,255,.95),inset_0_-1px_rgba(0,0,0,.06),0_36px_70px_-24px_rgba(24,24,27,.45),0_6px_16px_rgba(24,24,27,.12)] transition-transform duration-150 ease-out motion-reduce:transform-none"
        style={{ width, aspectRatio: "1.586", transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`, transformStyle: "preserve-3d" }}
        aria-label={`Wallet402 card, ${shown}, coming soon`}
        role="img"
      >
        {/* dithered print: dense in the lower right, fading out to the upper left */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage: ditherTile(9),
            backgroundSize: "8px 8px",
            imageRendering: "pixelated",
            maskImage: "linear-gradient(135deg, transparent 18%, rgba(0,0,0,.55) 55%, #000 92%)",
            WebkitMaskImage: "linear-gradient(135deg, transparent 18%, rgba(0,0,0,.55) 55%, #000 92%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.10]"
          style={{
            backgroundImage: ditherTile(4),
            backgroundSize: "8px 8px",
            imageRendering: "pixelated",
            maskImage: "radial-gradient(120% 90% at 0% 100%, #000 10%, transparent 60%)",
            WebkitMaskImage: "radial-gradient(120% 90% at 0% 100%, #000 10%, transparent 60%)",
          }}
        />
        {/* sheen that moves with the tilt */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 mix-blend-soft-light"
          style={{ background: `radial-gradient(60% 70% at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,.95), transparent 60%)` }}
        />

        <div className="relative flex h-full flex-col p-[6.5%]">
          <div className="flex items-start justify-between">
            <span className="text-[22px] font-semibold tracking-[-0.035em] text-ink" style={emboss}>
              Wallet402
            </span>
            <span className="chip-accent px-3 py-1 text-[12px] font-semibold">Coming soon</span>
          </div>

          {/* EMV chip and the contactless mark */}
          <div className="mt-[5%] flex items-center gap-3">
            <span
              aria-hidden
              className="relative block overflow-hidden rounded-[7px] border border-[#8a6d2b]/50 bg-[linear-gradient(135deg,#f4dc9c_0%,#d9b45f_45%,#b98f3c_70%,#e9cf86_100%)] shadow-[inset_0_1px_rgba(255,255,255,.7)]"
              style={{ width: 52, height: 40 }}
            >
              <span className="absolute inset-x-0 top-1/3 h-px bg-[#7a5c22]/45" />
              <span className="absolute inset-x-0 top-2/3 h-px bg-[#7a5c22]/45" />
              <span className="absolute inset-y-0 left-1/3 w-px bg-[#7a5c22]/45" />
              <span className="absolute inset-y-0 left-2/3 w-px bg-[#7a5c22]/45" />
              <span className="absolute left-1/2 top-1/2 h-[42%] w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-[3px] border border-[#7a5c22]/45 bg-[#e7c879]" />
            </span>
            <svg aria-hidden width="22" height="26" viewBox="0 0 22 26" fill="none" stroke="#3a3446" strokeWidth="2" strokeLinecap="round" opacity=".7">
              <path d="M3 9.5c1.6 2.2 1.6 4.8 0 7" />
              <path d="M8 6.5c3.2 4 3.2 9 0 13" />
              <path d="M13 3.5c4.8 5.8 4.8 13.2 0 19" />
            </svg>
          </div>

          <div className="mt-auto">
            <div className="num text-[40px] font-medium leading-none tracking-[-0.055em] text-[#a4b000]" style={{ textShadow: "0 1px 0 rgba(255,255,255,.7)" }}>
              {shown}
            </div>
            <div className="mono mt-2.5 text-[16px] tracking-[0.16em] text-zinc-600" style={emboss}>
              4242 •••• •••• 4242
            </div>
          </div>

          <div className="mt-3.5 flex items-end justify-between">
            <div className="flex items-center">
              {stack.map((s, i) => (
                <span key={i} className="relative" style={{ marginLeft: i === 0 ? 0 : -10, zIndex: stack.length - i }}>
                  <AgentLogo brand={s.brand} name={s.name} size={34} />
                </span>
              ))}
            </div>
            <span className="text-[28px] font-extrabold italic leading-none tracking-[-0.04em] text-ink/85" style={emboss}>
              VISA
            </span>
          </div>
        </div>
      </div>

      <div className={compact ? "mt-7" : "mt-9"}>
        <MetalButton size="sm" href={applyHref} onClick={onApply} icon={<CreditCard size={16} weight="bold" />}>
          Apply for the card
        </MetalButton>
      </div>
    </div>
  );
}
