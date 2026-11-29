"use client";

import { Plus } from "@phosphor-icons/react";
import type { CSSProperties, ReactNode } from "react";
import { AgentLogo } from "@/components/agent-logo";
import { PhantomConnect } from "@/components/onchain";
import { PhantomLogo } from "@/components/phantom";
import { Button } from "@/components/shell";

const FAN = [
  { brand: "claudecode", name: "Claude Code", amount: "$20", rotate: -14, left: "0%", top: 40 },
  { brand: "codex", name: "Codex", amount: "$20", rotate: -7, left: "19%", top: 30 },
  { brand: "grok", name: "Grok", amount: "$20", rotate: 0, left: "38%", top: 24 },
  { brand: "muse", name: "Muse", amount: "$20", rotate: 7, left: "57%", top: 30 },
  { brand: "cursor", name: "Cursor", amount: "$20", rotate: 14, left: "76%", top: 40 },
] as const;

/** One small Visa face, in the Wallet402 card style: paper gradient, chip, amount, VISA. */
function MiniCard({ brand, name, amount, style }: { brand?: string; name: string; amount: string; style?: CSSProperties }) {
  return (
    <div
      aria-hidden
      className="absolute overflow-hidden rounded-[10px] border border-black/[0.18] bg-[linear-gradient(140deg,#fbfbf8_0%,#ecece7_38%,#d9d9d3_72%,#cfcfc8_100%)] shadow-[inset_0_1px_rgba(255,255,255,.95),0_14px_28px_-12px_rgba(24,24,27,.45)]"
      style={{ width: 132, height: 84, ...style }}
    >
      <div className="flex h-full flex-col p-2.5">
        <div className="flex items-start justify-between">
          <span className="text-[11px] font-semibold tracking-[-0.03em] text-ink">Wallet402</span>
          <span className="h-3.5 w-5 rounded-[3px] border border-[#8a6d2b]/50 bg-[linear-gradient(135deg,#f4dc9c_0%,#d9b45f_45%,#b98f3c_70%,#e9cf86_100%)]" />
        </div>
        <div className="num mt-auto text-[17px] font-medium leading-none tracking-[-0.05em] text-[#a4b000]">{amount}</div>
        <div className="mt-1.5 flex items-end justify-between">
          <AgentLogo brand={brand} name={name} size={20} />
          <span className="text-[11px] font-extrabold italic leading-none tracking-[-0.04em] text-ink/85">VISA</span>
        </div>
      </div>
    </div>
  );
}

/**
 * One spend account: the cards sit directly behind each other, same centre,
 * each one peeking a little above the one in front. One card, with depth.
 */
function SingleStack() {
  const back = [
    { top: 0, scale: 0.9, opacity: 0.7, z: 1 },
    { top: 14, scale: 0.95, opacity: 0.85, z: 2 },
    { top: 28, scale: 1, opacity: 1, z: 3 },
  ];
  return (
    <div className="relative mx-auto h-[132px] w-full max-w-[260px]" aria-hidden>
      {back.map((b, i) => (
        <MiniCard
          key={i}
          brand="claudecode"
          name="travel-booker"
          amount="$20.00"
          style={{ left: "50%", top: b.top, zIndex: b.z, opacity: b.opacity, transform: `translateX(-50%) scale(${b.scale})` }}
        />
      ))}
    </div>
  );
}

/**
 * A group spend account: the cards spread out across the tile, fanned left to
 * right, one per agent in the group.
 */
function GroupFan() {
  return (
    <div className="relative mx-auto h-[152px] w-full max-w-[560px] origin-bottom scale-[0.55] min-[420px]:scale-75 sm:scale-90 lg:scale-100" aria-hidden>
      {FAN.map((c) => (
        <MiniCard
          key={c.brand}
          brand={c.brand}
          name={c.name}
          amount={c.amount}
          style={{ left: c.left, top: c.top, transform: `rotate(${c.rotate}deg)`, transformOrigin: "50% 100%" }}
        />
      ))}
    </div>
  );
}

function Tile({
  title,
  body,
  foot,
  visual,
  action,
  wide,
}: {
  title: string;
  body: string;
  foot: string;
  visual: ReactNode;
  action: ReactNode;
  wide?: boolean;
}) {
  return (
    <section className={`surface flex flex-col p-5 md:p-6 ${wide ? "md:col-span-6" : ""}`}>
      <div className="flex min-h-[152px] items-end justify-center">{visual}</div>
      <h2 className="bento-title mt-4 text-[19px]">{title}</h2>
      <p className="mt-1.5 max-w-md text-[14px] leading-snug text-muted">{body}</p>
      <p className="num mt-2 text-[12px] font-medium text-ink/70">{foot}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">{action}</div>
    </section>
  );
}

/**
 * The start of the dashboard, the page a user lands on after sign-in.
 * Two ways to spend, side by side in a Bento grid, plus Phantom for signing.
 *
 * A group organises agents under one name. Each agent in it keeps its own
 * spend account and its own limits; the group itself does not pool money.
 */
export function StartBento({
  agentCount,
  groupCount,
  onNewAgent,
  onNewGroup,
}: {
  agentCount: number;
  groupCount: number;
  onNewAgent: () => void;
  onNewGroup: () => void;
}) {
  return (
    <div className="mb-6 grid gap-3 md:grid-cols-6" aria-label="Start here">
      <div className="md:col-span-3">
        <Tile
          title="One agent, one spend account"
          body="Give a single agent its own Solana wallet, its own limits, and a fresh Visa per purchase. One card, one agent."
          foot={agentCount === 1 ? "1 agent so far" : `${agentCount} agents so far`}
          visual={<SingleStack />}
          action={
            <Button onClick={onNewAgent}>
              <Plus size={16} weight="bold" aria-hidden /> New agent
            </Button>
          }
        />
      </div>
      <div className="md:col-span-3">
        <Tile
          title="A group spend account"
          body="Make a group for a team, a project, or an environment, then add agents to it. Each agent keeps its own spend account and limits, under one group name."
          foot={groupCount === 1 ? "1 group so far" : `${groupCount} groups so far`}
          visual={<GroupFan />}
          action={
            <Button onClick={onNewGroup}>
              <Plus size={16} weight="bold" aria-hidden /> New group
            </Button>
          }
        />
      </div>
      <Tile
        wide
        title="Phantom wallet"
        body="Connect Phantom to sign the on-chain actions: create the Squads wallet, set limits, add USDC. Your keys never leave Phantom."
        foot="Solana · devnet"
        visual={
          <div className="flex w-full items-center justify-center gap-3 pb-1">
            <PhantomLogo size={72} />
            <span className="chip-accent px-3 py-1 text-[12px] font-semibold">Solana · devnet</span>
          </div>
        }
        action={<PhantomConnect />}
      />
    </div>
  );
}
