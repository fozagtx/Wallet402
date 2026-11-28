"use client";

import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/shell";
import { when } from "@/lib/format";
import type { Claim } from "@/lib/types";

const origin = () => window.location.origin;

/** The one-time setup code that connects an agent, and the command that uses it. */
export function ClaimPanel({ claim, agentName, onDone }: { claim: Claim; agentName: string; onDone?: () => void }) {
  const site = useSyncExternalStore(() => () => {}, origin, () => "https://getwallet402.vercel.app");
  // What the person pastes into their agent's chat. The agent reads /skill.md and does the rest.
  const message = `Set yourself up with Wallet402 so you can pay for things with your own card. Follow ${site}/skill.md and use the setup code ${claim.code}.`;

  return (
    <div className="rounded-[18px] border border-ink/15 bg-[var(--glow-1)]/25 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted">Setup code for {agentName}</p>
          <p className="mono mt-1 text-[clamp(24px,3vw,30px)] font-semibold tracking-[0.06em]">{claim.code}</p>
          <p className="mt-1 text-[12px] text-muted">Works once, until {when(claim.expires_at)}. You won’t see it again.</p>
        </div>
        {onDone ? (
          <button type="button" onClick={onDone} className="inline-flex min-h-9 items-center rounded-full px-3 text-[12px] text-muted hover:text-ink">
            Done
          </button>
        ) : null}
      </div>
      <p className="mt-5 text-[13px] font-medium">Send this to {agentName}:</p>
      <p className="mt-2 rounded-[12px] border border-line bg-surface px-3.5 py-3 text-[14px] leading-relaxed">{message}</p>
      <div className="mt-3">
        <CopyButton text={message} label="Copy message" />
      </div>
      <p className="mt-3 text-[12px] text-muted">It shows up here as connected within a minute.</p>
    </div>
  );
}

export function Snippet({ text }: { text: string }) {
  return (
    <div className="relative mt-2">
      <pre className="mono overflow-x-auto rounded-[12px] bg-zinc-950 p-3.5 pr-20 text-[12px] leading-relaxed text-white/85">{text}</pre>
      <div className="absolute right-2 top-2">
        <CopyButton text={text} />
      </div>
    </div>
  );
}
