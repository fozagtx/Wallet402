"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { HeroBackground } from "@/components/hero-background";
import { ProductAnimation } from "@/components/product-animation";
import { UsdcOnSolana } from "@/components/brand-logos";
import { AwwwardsNav } from "@/components/ui/awwwards-nav";
import { FeatureCopy, Panel, ResearchBentoGrid } from "@/components/ui/research-bento-grid";
import { SiElevenlabs, SiSolana, SiSupabase } from "react-icons/si";
import { TwistingRibbon } from "@/components/ui/twisting-ribbon";
import { MagneticSpotlightMarquee } from "@/components/ui/magnetic-spotlight-marquee";
import { PRODUCT_TILES } from "@/lib/product-tiles";
import { APP_NAME } from "@/lib/config";

// The ribbon in brand colours: coral face, peach / lavender / paper folds.
const RIBBON = { face: "#f6a19a", foldA: "#ffcf8a", foldB: "#c9b7f2", foldC: "#fffdf9" };

// One clean bar: logo, a "More" menu, two links, Sign in. Phones drop the two links.
const NAV_ITEMS = [
  { label: "How it works", href: "#how" },
  { label: "Market", href: "/market" },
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
      { label: "Features", href: "#features" },
      { label: "Market", href: "/market" },
    ],
  },
  {
    title: "Sell",
    links: [
      { label: "New product", href: "/products/new" },
      { label: "Your products", href: "/products" },
    ],
  },
  {
    title: "For agents",
    links: [
      { label: "Product catalog", href: "/api/catalog" },
      { label: "Buy over x402", href: "#features" },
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
      <section className="relative isolate flex min-h-[92svh] flex-col items-center justify-center overflow-hidden px-4 pb-16 pt-[110px]">
        {/* The twisting ribbon runs behind the hero. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <TwistingRibbon className="rounded-none" segments={320} waveAmplitude={1.15} lightColors={RIBBON} />
        </div>
        <div className="grid w-full max-w-6xl items-center gap-12 md:grid-cols-[1.05fr_1fr]">
          <div className="flex flex-col items-center text-center md:items-start md:text-left">
            <h1 className="text-balance text-[clamp(42px,6.6vw,84px)] font-semibold leading-[0.95] tracking-[-0.05em] text-ink">
              Sell what you know at the speed of thought.
            </h1>
            <p className="mt-5 max-w-md text-pretty text-[19px] leading-snug text-ink/70">Say it. We build the product from your real work. People and AI agents buy it.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <CTA onClick={onSignIn}>Start talking</CTA>
              <a href="/market" className="inline-flex min-h-12 items-center rounded-full border border-line bg-surface/70 px-6 text-[15px] font-medium text-ink backdrop-blur hover:bg-surface">
                Browse the market
              </a>
            </div>
            <UsdcOnSolana size={18} className="mt-6 text-[14px] text-ink/70" />
          </div>
          <div id="sell" className="scroll-mt-24">
            <ProductAnimation />
          </div>
        </div>
      </section>

      {/* The strip of product covers follows the cursor; the words part around it. */}
      <MagneticSpotlightMarquee
        className="min-h-[760px]"
        images={PRODUCT_TILES}
        restOffset={phone ? 230 : 260}
        navEmail=""
        navLinks=""
        title={["Know it.", "Sell it."]}
        subtitle={["Sell to humans", "and AI agents"]}
        paragraphs={[
          ["Say what you’re good at.", "Link the work you’ve shipped.", "The agent writes the product from it."],
          ["Every section cites a real page.", "People pay with a link.", "Agents pay over x402. USDC on Solana."],
        ]}
        footerText="Example covers. Real products are on the market."
      />

      <div className="px-4 md:px-8">
        <HowItWorks />
        <Features />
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
            Your know-how, for sale tonight.
          </h2>
          <div className="mt-8">
            <CTA onClick={onSignIn}>Make your first product</CTA>
          </div>
        </HeroBackground>
        <footer className="mx-auto mt-16 flex w-full max-w-6xl flex-col gap-3 border-t border-line py-8 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="font-semibold tracking-[-0.03em] text-ink">{APP_NAME}</span>
          <span>ElevenLabs · Firecrawl · Pollar · Supabase · Solana</span>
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

function SectionHead({ id, kicker, title }: { id: string; kicker: string; title: string }) {
  return (
    <div id={id} className="scroll-mt-24">
      <p className="text-[13px] font-medium text-muted">{kicker}</p>
      <h2 className="mt-2 max-w-2xl text-balance text-[clamp(30px,4vw,48px)] font-semibold leading-[1.02] tracking-[-0.04em]">{title}</h2>
    </div>
  );
}

// ─── How it works ────────────────────────────────────────────────────────────

const STEPS: { title: string; body: string; ui: ReactNode }[] = [
  {
    title: "Say it",
    body: "What you know, the format, the price.",
    ui: (
      <div className="flex items-center gap-3">
        <span className="flex h-9 items-center gap-[3px]">
          {[10, 22, 14, 28, 18, 24, 12, 20, 8].map((h, i) => (
            <span key={i} className="w-[3px] rounded-full bg-ink/70" style={{ height: h }} />
          ))}
        </span>
        <span className="text-[13px] text-ink/80">“Turn my landing page process into a checklist, $25”</span>
      </div>
    ),
  },
  {
    title: "Link your work",
    body: "Portfolio, repos, case studies. Firecrawl reads them.",
    ui: (
      <div className="flex flex-col gap-1.5">
        <Chip>github.com/you/site</Chip>
        <Chip>you.dev/case-study</Chip>
      </div>
    ),
  },
  {
    title: "Hear it back",
    body: "Title, price and sections read aloud. Say confirm.",
    ui: (
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-surface">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
            <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
          </svg>
        </span>
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunk">
          <span className="block h-full w-3/5 rounded-full bg-ink/70" />
        </span>
      </div>
    ),
  },
  {
    title: "Get paid",
    body: "People and AI agents buy it in USDC.",
    ui: (
      <div className="flex items-center justify-between rounded-xl border border-line bg-paper/60 px-3 py-2">
        <span className="text-[13px] font-medium">An AI agent bought it</span>
        <span className="rounded-full bg-[#edff00] px-2 py-0.5 text-[11px] font-semibold text-black">+$25</span>
      </div>
    ),
  },
];

function Chip({ children }: { children: ReactNode }) {
  return <span className="mono truncate rounded-lg border border-line bg-paper/60 px-2.5 py-1.5 text-[12px] text-ink/80">{children}</span>;
}

function HowItWorks() {
  return (
    <section className="mx-auto mt-24 w-full max-w-6xl">
      <SectionHead id="how" kicker="How it works" title="From a sentence to a product on sale in minutes." />
      <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="surface flex flex-col p-5">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-sunk text-[13px] font-semibold">{i + 1}</span>
            <h3 className="mt-4 text-[18px] font-semibold tracking-[-0.02em]">{s.title}</h3>
            <p className="mt-1 text-[14px] leading-snug text-muted">{s.body}</p>
            <div className="mt-auto pt-6">{s.ui}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ─── Features bento ──────────────────────────────────────────────────────────

const STACK = [
  { name: "ElevenLabs", icon: SiElevenlabs },
  { name: "Firecrawl", icon: FirecrawlIcon },
  { name: "Pollar", icon: PollarIcon },
  { name: "Supabase", icon: SiSupabase },
  { name: "Solana", icon: SiSolana },
] as const;

function FirecrawlIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12.6 2c.4 2.6-.6 4.3-2 5.9C9 9.7 7 11.6 7 14.9 7 18.3 9.4 21 12.4 21c3.2 0 5.6-2.6 5.6-6 0-2.5-1.2-4.2-2.6-5.6.1 1.6-.4 2.9-1.5 3.6.3-3.9-.7-7.6-1.3-11z" />
    </svg>
  );
}

function PollarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M5 3h8.5a6.5 6.5 0 0 1 0 13H9v5H5V3zm4 4v5h4.5a2.5 2.5 0 0 0 0-5H9z" />
    </svg>
  );
}

function Features() {
  return (
    <section className="mx-auto mt-32 w-full max-w-6xl">
      <SectionHead id="features" kicker="Features" title="Built from your real work. Sold to anyone." />
      <div className="mt-10 overflow-hidden rounded-[22px]">
        <ResearchBentoGrid
          className="h-auto overflow-visible"
          brands={STACK}
          defaultSelectedBrand={0}
          previousPrice={49}
          monthlyPrice={25}
          userLabel="You"
          collaboratorLabel="Agent"
          copy={{
            showcaseTitle: "Five tools, one sentence.",
            showcaseDescription: "ElevenLabs hears you. Firecrawl reads your work. Pollar signs you in and moves the USDC. Supabase keeps it live. Solana settles it.",
            pricingTitle: (
              <>
                Your price.
                <br />
                Paid in USDC.
              </>
            ),
            pricingDescription: "Buyers pay the exact price on Solana. A wrong amount never unlocks the product.",
            pauseTitle: (
              <>
                Hear it back.
                <br />
                Say confirm.
              </>
            ),
            activeDescription: "Title, price and every section read aloud. Nothing is listed until you confirm.",
            pausedDescription: "Listed. People and agents can buy it now.",
            buttonLabel: "List it",
            buttonPressedLabel: "Listed",
          }}
        />
        <div className="grid gap-2.5 bg-[#eeeeeb] p-2 pt-0 sm:gap-3 sm:p-3 sm:pt-0 md:grid-cols-3">
          <BentoPanel title="Every section cites real work" body="Nothing is invented. Each section links to the page it came from.">
            <div className="flex flex-col gap-1.5">
              {[
                ["Structure the hero first", "you.dev/case-study"],
                ["Ship the copy before the colours", "github.com/you/site"],
              ].map(([h, src]) => (
                <div key={h} className="rounded-[9px] border border-black/[0.1] bg-white/70 px-3 py-2">
                  <div className="text-[14px] font-medium tracking-[-0.02em]">{h}</div>
                  <div className="text-[11px] text-zinc-500 underline decoration-black/20 underline-offset-2">from {src}</div>
                </div>
              ))}
            </div>
          </BentoPanel>
          <BentoPanel title="AI agents buy too" body="Every product answers agents with HTTP 402 and delivers after a USDC payment over x402.">
            <pre className="mono overflow-hidden rounded-[10px] bg-zinc-950 p-3 text-[11px] leading-relaxed text-white/85">
              {`GET /api/p/landing-checklist/buy
← 402 Payment Required
  25.00 USDC · solana
→ PAYMENT-SIGNATURE
← 200  sections: [ … ]`}
            </pre>
          </BentoPanel>
          <BentoPanel title="Sales, live" body="Every sale shows up the moment the USDC lands on Solana.">
            <div className="flex flex-col gap-1.5">
              {[
                ["A person", "paid with a link"],
                ["An AI agent", "paid over x402"],
              ].map(([who, via]) => (
                <div key={who} className="flex items-center justify-between rounded-[9px] border border-black/[0.1] bg-white/70 px-3 py-2 text-[13px]">
                  <span>
                    <span className="font-medium">{who}</span> <span className="text-zinc-500">{via}</span>
                  </span>
                  <span className="rounded-full bg-[#edff00] px-2 py-0.5 text-[10px] font-semibold text-black">+$25</span>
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
