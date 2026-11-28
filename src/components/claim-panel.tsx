"use client";

import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/shell";
import { when } from "@/lib/format";
import type { Claim } from "@/lib/types";

const origin = () => window.location.origin;

/** The one-time code an agent trades for its API key, with the commands that do it. */
export function ClaimPanel({ claim, agentName, onDone }: { claim: Claim; agentName: string; onDone?: () => void }) {
  const site = useSyncExternalStore(() => () => {}, origin, () => "https://pennypay.vercel.app");
  const slug = agentName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "agent";
  const cli = `PENNYPAY_URL=${site} npm run agent -- onboard --claim ${claim.code} --wallet ${slug}`;
  const sdk = `import { Pennypay } from "./sdk/pennypay.ts";

const agent = await Pennypay.onboard({ claimCode: "${claim.code}", wallet: "${slug}", baseUrl: "${site}" });
const card = await agent.buyCard({ amount: "5.00", purpose: "Domain renewal" });
// card = { number, cvc, exp_month, exp_year, last4, test_card }`;

  return (
    <div className="rounded-[18px] border border-ink/15 bg-[var(--glow-1)]/25 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted">Claim code for {agentName}</p>
          <p className="mono mt-1 text-[clamp(24px,3vw,30px)] font-semibold tracking-[0.06em]">{claim.code}</p>
          <p className="mt-1 text-[12px] text-muted">One use, until {when(claim.expires_at)}. Shown once.</p>
        </div>
        <div className="flex gap-2">
          <CopyButton text={claim.code} label="Copy code" />
          {onDone ? (
            <button type="button" onClick={onDone} className="inline-flex min-h-9 items-center rounded-full px-3 text-[12px] text-muted hover:text-ink">
              Done
            </button>
          ) : null}
        </div>
      </div>
      <p className="mt-5 text-[13px] text-ink/80">
        Run this where the agent lives. It creates the agent&rsquo;s own Open Wallet Standard Solana wallet and card key, then trades the code for an API key:
      </p>
      <Snippet text={cli} />
      <p className="mt-4 text-[13px] text-ink/80">Or from the agent&rsquo;s code:</p>
      <Snippet text={sdk} />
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
