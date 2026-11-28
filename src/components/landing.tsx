"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { SiSolana, SiSupabase } from "react-icons/si";
import { HeroBackground } from "@/components/hero-background";
import { AwwwardsNav } from "@/components/ui/awwwards-nav";
import { FeatureCopy, Panel, ResearchBentoGrid } from "@/components/ui/research-bento-grid";
import { APP_NAME } from "@/lib/config";

// One clean bar: logo, a "More" menu, two links, Sign in. Phones drop the two links.
const NAV_ITEMS = [
  { label: "How it works", href: "#how" },
  { label: "Controls", href: "#controls" },
];
const PHONE = "(max-width: 639px)";
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const NAV_COLUMNS = [
  {
    title: "Explore",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Spend controls", href: "#controls" },
      { label: "Why not your own card", href: "#why" },
    ],
  },
  {
    title: "App",
    links: [
      { label: "Fleet", href: "/agents" },
      { label: "Approvals", href: "/approvals" },
      { label: "Cards", href: "/cards" },
    ],
  },
  {
    title: "Built on",
    links: [
      { label: "Pollar Visa cards", href: "#controls" },
      { label: "x402 on Solana", href: "#how" },
    ],
  },
];

export function Landing({ onSignIn }: { onSignIn: () => void }) {
  const phone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);
  return (
    <>
      <AwwwardsNav
        key={phone ? "phone" : "wide"}
        placement="top"
        items={phone ? [] : NAV_ITEMS}
        columns={NAV_COLUMNS}
        className="border-line bg-surface/80 shadow-[0_20px_50px_-30px_rgba(29,23,48,.45)]"
        start={<span className="text-[17px] font-semibold tracking-[-0.03em] text-ink">{APP_NAME}</span>}
        end={
          <button onClick={onSignIn} className="h-full rounded-[10px] bg-ink px-4 text-sm font-medium text-surface hover:bg-ink/85">
            Sign in
          </button>
        }
      />
      <section className="relative isolate overflow-hidden px-4 pb-16 pt-[128px] md:pt-[150px]">
        {/* Colour stays below the words: a soft brand glow behind the product, never behind the copy. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-[radial-gradient(55%_65%_at_50%_100%,rgba(246,161,154,0.45),rgba(201,183,242,0.3)_45%,rgba(255,207,138,0.12)_65%,transparent_80%)]"
        />
        <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <h1 className="text-balance text-[clamp(36px,5.2vw,66px)] font-semibold leading-[1.02] tracking-[-0.045em] text-ink">
            Full spend management &amp; virtual Visa cards for AI&nbsp;agents.
          </h1>
          <p className="mt-5 text-balance text-[clamp(18px,1.8vw,22px)] leading-snug text-ink/75">
            Pay USDC on Solana, get a real Visa card number in ~60&nbsp;seconds.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <CTA onClick={onSignIn}>Start your fleet</CTA>
            <a href="#how" className="inline-flex min-h-12 items-center rounded-full border border-line bg-surface/70 px-6 text-[15px] font-medium text-ink hover:bg-surface">
              See how it works
            </a>
          </div>
        </div>

        <HeroProof />
        <Facts />
      </section>

      <div className="px-4 md:px-8">
        <HowItWorks />
        <Controls />
        <WhySection />
        <HeroBackground
          kind="mesh"
          colors={["#ffcf8a", "#f6a19a", "#c9b7f2", "#f4f1ec"]}
          background="#f4f1ec"
          speed={0.35}
          grain={0.1}
          fade={false}
          className="mx-auto mt-32 min-h-0 w-full max-w-6xl rounded-[28px] px-6 py-24"
        >
          <h2 className="max-w-2xl text-balance text-[clamp(30px,4.4vw,52px)] font-semibold leading-[1.02] tracking-[-0.04em] text-ink">
            Let your agents shop. Keep your own card in your pocket.
          </h2>
          <div className="mt-8">
            <CTA onClick={onSignIn}>Add your first agent</CTA>
          </div>
        </HeroBackground>
        <footer className="mx-auto mt-16 flex w-full max-w-6xl flex-col gap-3 border-t border-line py-8 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="font-semibold tracking-[-0.03em] text-ink">{APP_NAME}</span>
          <span>Pollar · Solana · x402 · Open Wallet Standard · Supabase · Solana devnet, test USDC</span>
        </footer>
      </div>
    </>
  );
}

function CTA({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="min-h-12 rounded-full bg-ink px-7 text-[15px] font-medium text-surface transition-colors duration-150 hover:bg-ink/85">
      {children}
    </button>
  );
}

function SectionHead({ id, kicker, title, body }: { id: string; kicker: string; title: string; body?: string }) {
  return (
    <div id={id} className="scroll-mt-24">
      <p className="text-[13px] font-medium text-muted">{kicker}</p>
      <h2 className="mt-2 max-w-2xl text-balance text-[clamp(30px,4vw,48px)] font-semibold leading-[1.02] tracking-[-0.04em]">{title}</h2>
      {body ? <p className="mt-4 max-w-xl text-[16px] leading-snug text-ink/70">{body}</p> : null}
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="mono truncate rounded-lg border border-line bg-paper/60 px-2.5 py-1.5 text-[12px] text-ink/80">{children}</span>;
}

// ─── Hero proof: the real call, the card it returns, and the facts ──────────

function HeroProof() {
  return (
    <div className="mx-auto mt-14 grid w-full max-w-5xl items-center gap-5 md:grid-cols-[1.25fr_1fr] md:gap-8">
      <div className="overflow-hidden rounded-[20px] bg-zinc-950 text-left shadow-[0_30px_70px_-35px_rgba(29,23,48,.8)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <span className="mono text-[11px] text-white/50">agent.ts</span>
          <span className="mono text-[11px] text-white/50">one line</span>
        </div>
        <pre className="mono whitespace-pre-wrap break-words px-4 py-4 text-[12px] leading-[1.7] text-white/85 sm:whitespace-pre sm:text-[13px]">
          <span className="text-white/45">{"// your agent's own OWS wallet on Solana\n"}</span>
          {"const agent = Pennypay.load({ wallet: \"my-agent\" });\n\n"}
          <span className="text-[#edff00]">{"const card = await agent.buyCard({ amount: \"5.00\" });"}</span>
          {"\n\n"}
          <span className="text-white/45">{"// → { number, cvc, exp_month, exp_year }\n// paid 5.00 USDC on Solana, inside your limits"}</span>
        </pre>
      </div>
      <div className="mx-auto w-full max-w-[280px] -rotate-3 sm:max-w-[340px]">
        <div className="aspect-[1.586] rounded-[20px] bg-[linear-gradient(135deg,#ffcf8a_0%,#f6a19a_45%,#c9b7f2_100%)] p-5 text-ink shadow-[0_28px_60px_-28px_rgba(29,23,48,.7)]">
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-start justify-between">
              <span className="text-[14px] font-semibold tracking-[-0.02em]">Pennypay</span>
              <span className="text-[14px] font-semibold italic tracking-wide">VISA</span>
            </div>
            <div className="text-left">
              <div className="mono text-[clamp(14px,2.6vw,17px)] tracking-[0.14em]">•••• •••• •••• ••••</div>
              <div className="mt-2 flex items-end justify-between text-[12px]">
                <span>Issued to your agent</span>
                <span className="num text-[15px] font-semibold">$5.00</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const FACTS = [
  { big: "~60 s", small: "from request to a card number" },
  { big: "1", small: "Solana transaction, from the agent's own wallet" },
  { big: "0", small: "custody: USDC goes wallet to wallet" },
  { big: "1:1", small: "5 USDC buys a $5 card" },
];

function Facts() {
  return (
    <dl className="mx-auto mt-14 grid w-full max-w-5xl grid-cols-2 gap-px overflow-hidden rounded-[18px] border border-line bg-line md:grid-cols-4">
      {FACTS.map((f) => (
        <div key={f.big} className="bg-surface/90 px-5 py-4 text-left backdrop-blur">
          <dt className="num text-[clamp(24px,2.6vw,30px)] font-semibold tracking-[-0.03em] text-ink">{f.big}</dt>
          <dd className="mt-0.5 text-[13px] leading-snug text-muted">{f.small}</dd>
        </div>
      ))}
    </dl>
  );
}

// ─── How it works ────────────────────────────────────────────────────────────

const STEPS: { title: string; body: string; ui: ReactNode }[] = [
  {
    title: "Add an agent",
    body: "Name it, set its limits, get a one-time claim code.",
    ui: (
      <div className="flex flex-col gap-1.5">
        <Chip>travel-booker · $25 a card</Chip>
        <Chip>PP-7KQ4-M2XD</Chip>
      </div>
    ),
  },
  {
    title: "It makes its own wallet",
    body: "One command creates an Open Wallet Standard Solana wallet on the agent's machine.",
    ui: <Chip>npm run agent -- onboard --claim PP-7KQ4-M2XD</Chip>,
  },
  {
    title: "It pays over x402",
    body: "The agent asks for a card, gets HTTP 402, pays USDC from its wallet. One Solana transaction.",
    ui: (
      <div className="flex flex-col gap-1.5">
        <Chip>← 402 · 5.00 USDC</Chip>
        <Chip>→ PAYMENT-SIGNATURE</Chip>
      </div>
    ),
  },
  {
    title: "It gets a Visa",
    body: "Issued from your Pollar card account, capped at its value, sealed so only that agent can read it.",
    ui: (
      <div className="flex items-center justify-between rounded-xl border border-line bg-paper/60 px-3 py-2">
        <span className="mono text-[13px] font-medium">•••• 8817</span>
        <span className="rounded-full bg-[#edff00] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-black">Ready</span>
      </div>
    ),
  },
];

function HowItWorks() {
  return (
    <section className="mx-auto mt-24 w-full max-w-6xl">
      <SectionHead id="how" kicker="How it works" title="From a claim code to a card number in under a minute." />
      <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="surface flex flex-col p-5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-sunk text-[13px] font-semibold">{i + 1}</span>
            <h3 className="mt-4 text-[18px] font-semibold tracking-[-0.02em]">{s.title}</h3>
            <p className="mt-1 text-[14px] leading-snug text-muted">{s.body}</p>
            <div className="mt-auto flex min-w-0 flex-col pt-6">{s.ui}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ─── Controls bento ──────────────────────────────────────────────────────────

function PollarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M5 3h8.5a6.5 6.5 0 0 1 0 13H9v5H5V3zm4 4v5h4.5a2.5 2.5 0 0 0 0-5H9z" />
    </svg>
  );
}

function OwsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <rect x="3" y="6" width="18" height="13" rx="3.5" />
      <path d="M3 10.5h18M16 14.5h1.5" strokeLinecap="round" />
    </svg>
  );
}

function X402Icon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <text x="12" y="16" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="ui-monospace, monospace">
        402
      </text>
    </svg>
  );
}

const STACK = [
  { name: "Pollar", icon: PollarIcon },
  { name: "Solana", icon: SiSolana },
  { name: "x402", icon: X402Icon },
  { name: "Open Wallet Standard", icon: OwsIcon },
  { name: "Supabase", icon: SiSupabase },
] as const;

function Controls() {
  return (
    <section className="mx-auto mt-32 w-full max-w-6xl">
      <SectionHead
        id="controls"
        kicker="Spend controls"
        title="The control plane an operator actually wants."
        body="Limits are checked in one locked database call, so two purchases at the same moment can't both slip under a cap."
      />
      <div className="mt-10 overflow-hidden rounded-[22px]">
        <ResearchBentoGrid
          className="h-auto overflow-visible"
          brands={STACK}
          defaultSelectedBrand={0}
          previousPrice={40}
          monthlyPrice={25}
          userLabel="You"
          collaboratorLabel="Agent"
          copy={{
            showcaseTitle: "Five tools, one control plane.",
            showcaseDescription: "Pollar issues the Visa. Solana and x402 move the USDC. The Open Wallet Standard holds each agent's keys. Supabase keeps the dashboard live.",
            priceLabel: "Card asked for",
            pricingTitle: (
              <>
                Over the limit?
                <br />
                403, at once.
              </>
            ),
            pricingDescription: "An agent asks for $40 with a $25 cap per card. Refused at the API, told exactly what's left. Limits per card, per 24 hours and for life.",
            pauseTitle: (
              <>
                One switch
                <br />
                stops an agent.
              </>
            ),
            activeDescription: "Suspend from the dashboard and the agent's very next purchase is refused. Waiting approvals cancel themselves.",
            pausedDescription: "Suspended. Every request gets a 403 until you resume it.",
            buttonLabel: "Suspend",
            buttonPressedLabel: "Resume",
          }}
        />
        <div className="grid gap-2.5 bg-[#eeeeeb] p-2 pt-0 sm:gap-3 sm:p-3 sm:pt-0 md:grid-cols-3">
          <BentoPanel title="Approval queue" body="Route any card over a threshold to a human. The agent hears over a signed webhook the moment you decide.">
            <div className="rounded-[10px] border border-black/[0.1] bg-white/70 p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[20px] font-semibold tracking-[-0.03em]">$120.00</span>
                <span className="text-[11px] text-zinc-500">research-bot · 2 min ago</span>
              </div>
              <p className="mt-1 text-[12px] text-zinc-600">“Annual API plan for the data provider”</p>
              <div className="mt-2.5 flex gap-1.5">
                <span className="rounded-full border border-black/15 px-2.5 py-1 text-[11px] font-medium">Reject</span>
                <span className="rounded-full bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white">Approve</span>
              </div>
            </div>
          </BentoPanel>
          <BentoPanel title="Sealed to the agent" body="Your browser reveals the card through Pollar and seals it to the agent's key. Pennypay stores ciphertext only.">
            <pre className="mono overflow-hidden rounded-[10px] bg-zinc-950 p-3 text-[11px] leading-relaxed text-white/85">
              {`card: {
  last4: "8817",
  sealed: {
    alg: "X25519-HKDF-SHA256-A256GCM",
    ct: "q9Zt…Hk2="
  }
}`}
            </pre>
          </BentoPanel>
          <BentoPanel title="Full audit log" body="Every change: who, when, from which IP and user agent. Append-only, searchable.">
            <div className="flex flex-col gap-1.5">
              {[
                ["agent.suspended", "You", "81.2.69.1"],
                ["card.issued", "You", "•••• 8817"],
                ["order.refused", "travel-booker", "over 24 h"],
              ].map(([a, who, note]) => (
                <div key={a} className="flex items-center justify-between rounded-[9px] border border-black/[0.1] bg-white/70 px-3 py-2 text-[12px]">
                  <span className="mono font-medium">{a}</span>
                  <span className="text-zinc-500">
                    {who} · {note}
                  </span>
                </div>
              ))}
            </div>
          </BentoPanel>
        </div>
      </div>
    </section>
  );
}

function BentoPanel({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <Panel className="min-h-[300px]">
      <div className="absolute inset-x-5 top-5 sm:inset-x-7 sm:top-7">{children}</div>
      <FeatureCopy title={title}>{body}</FeatureCopy>
    </Panel>
  );
}

// ─── Why not just give the agent your card ────────────────────────────────────

const WHY_ROWS: { label: string; theirs: string; ours: string }[] = [
  { label: "Who sees your card number", theirs: "The agent, its logs, its tools", ours: "Nobody: each agent gets its own card" },
  { label: "Most it can spend", theirs: "Your whole credit line", ours: "The card's value, and your limits" },
  { label: "Stopping it", theirs: "Cancel your card, update everything", ours: "One switch, refused at once" },
  { label: "What happened, and who did it", theirs: "Your bank statement, later", ours: "A live audit log" },
  { label: "Running ten agents as a business", theirs: "Ten people's cards", ours: "Ten wallets, one dashboard" },
];

function WhySection() {
  return (
    <section id="why" className="mx-auto mt-32 w-full max-w-6xl scroll-mt-24">
      <SectionHead
        id="why-head"
        kicker="Why not your own card"
        title="Agents can already decide what to buy. Paying is the risky part."
        body="Handing an agent your card number gives it everything you have. Pennypay gives it a wallet with a budget, and a fresh card for each purchase."
      />
      <div className="surface mt-8 overflow-hidden">
        <div className="grid grid-cols-[1.2fr_1fr_1fr] border-b border-line bg-sunk/60 px-5 py-3 text-[13px] font-medium text-muted">
          <span />
          <span>Your card in the agent</span>
          <span className="text-ink">Pennypay</span>
        </div>
        {WHY_ROWS.map((r) => (
          <div key={r.label} className="grid grid-cols-[1.2fr_1fr_1fr] gap-3 border-b border-dashed border-line px-5 py-4 text-[14px] last:border-0">
            <span className="text-muted">{r.label}</span>
            <span>{r.theirs}</span>
            <span className="font-semibold">{r.ours}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-muted">Runs on Solana devnet with test USDC and Pollar&rsquo;s Test mode until live mode.</p>
    </section>
  );
}
