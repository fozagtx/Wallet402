"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { HeroBackground } from "@/components/hero-background";
import { ReadAnimation } from "@/components/read-animation";
import { UsdcOnSolana } from "@/components/brand-logos";
import { AwwwardsNav } from "@/components/ui/awwwards-nav";
import { FeatureCopy, Panel, ResearchBentoGrid } from "@/components/ui/research-bento-grid";
import { SiSolana, SiSupabase } from "react-icons/si";
import { TwistingRibbon } from "@/components/ui/twisting-ribbon";
import { MagneticSpotlightMarquee } from "@/components/ui/magnetic-spotlight-marquee";
import { PRODUCT_TILES } from "@/lib/product-tiles";
import { APP_NAME } from "@/lib/config";

// The ribbon in brand colours: coral face, peach / lavender / paper folds.
const RIBBON = { face: "#f6a19a", foldA: "#ffcf8a", foldB: "#c9b7f2", foldC: "#fffdf9" };

// One clean bar: logo, a "More" menu, two links, Sign in. Phones drop the two links.
const NAV_ITEMS = [
  { label: "How it works", href: "#how" },
  { label: "Library", href: "/library" },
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
      { label: "Library", href: "/library" },
    ],
  },
  {
    title: "Writers",
    links: [
      { label: "Import your posts", href: "/posts/import" },
      { label: "Your earnings", href: "/posts" },
    ],
  },
  {
    title: "For agents",
    links: [
      { label: "llms.txt", href: "/llms.txt" },
      { label: "Catalog (x402)", href: "/api/catalog" },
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
              Get paid when AI reads your work.
            </h1>
            <p className="mt-5 max-w-md text-pretty text-[19px] leading-snug text-ink/70">Gate your best posts. People read the start free. AI agents pay per read.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <CTA onClick={onSignIn}>Gate your posts</CTA>
              <a href="/library" className="inline-flex min-h-12 items-center rounded-full border border-line bg-surface/70 px-6 text-[15px] font-medium text-ink backdrop-blur hover:bg-surface">
                Browse the library
              </a>
            </div>
            <UsdcOnSolana size={18} className="mt-6 text-[14px] text-ink/70" />
          </div>
          <ReadAnimation />
        </div>
      </section>

      {/* The strip of product covers follows the cursor; the words part around it. */}
      <MagneticSpotlightMarquee
        className="min-h-[760px]"
        images={PRODUCT_TILES}
        restOffset={phone ? 230 : 260}
        navEmail=""
        navLinks=""
        title={["Write it.", "Get paid."]}
        subtitle={["AI reads you", "every day"]}
        paragraphs={[
          ["AI answers give your readers the gist.", "They stop clicking.", "You stop earning."],
          ["Gate the full post.", "Agents pay per read over x402.", "USDC on Solana, straight to you."],
        ]}
        footerText="Example posts. Real ones are in the library."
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
            Your posts are already being read by AI. Get paid for it.
          </h2>
          <div className="mt-8">
            <CTA onClick={onSignIn}>Import your posts</CTA>
          </div>
        </HeroBackground>
        <footer className="mx-auto mt-16 flex w-full max-w-6xl flex-col gap-3 border-t border-line py-8 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="font-semibold tracking-[-0.03em] text-ink">{APP_NAME}</span>
          <span>Firecrawl · Pollar · Supabase · Solana · x402</span>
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
    title: "Paste your site",
    body: "Blog, newsletter or docs. Firecrawl finds your posts.",
    ui: <Chip>yourblog.com</Chip>,
  },
  {
    title: "Pick posts and a price",
    body: "Gate the deep ones. A few cents per read.",
    ui: (
      <div className="flex flex-col gap-1.5">
        <Chip>✓ How I cut build time in half</Chip>
        <Chip>✓ The pricing page teardown</Chip>
      </div>
    ),
  },
  {
    title: "AI agents pay per read",
    body: "HTTP 402, then USDC over x402. People pay with a link.",
    ui: (
      <div className="mono rounded-xl bg-ink px-3 py-2 text-[11.5px] text-surface/90">
        ← 402 · 0.05 USDC → ✓ 200
      </div>
    ),
  },
  {
    title: "Watch it add up",
    body: "Every read lands in your wallet, live.",
    ui: (
      <div className="flex items-center justify-between rounded-xl border border-line bg-paper/60 px-3 py-2">
        <span className="text-[13px] font-medium">An AI agent read it</span>
        <span className="rounded-full bg-[#edff00] px-2 py-0.5 text-[11px] font-semibold text-black">+$0.05</span>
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
      <SectionHead id="how" kicker="How it works" title="From your blog to paid reads in five minutes." />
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
      <SectionHead id="features" kicker="Features" title="Your writing, readable by AI, on your terms." />
      <div className="mt-10 overflow-hidden rounded-[22px]">
        <ResearchBentoGrid
          className="h-auto overflow-visible"
          brands={STACK}
          defaultSelectedBrand={0}
          previousPrice={0}
          monthlyPrice={0.05}
          userLabel="You"
          collaboratorLabel="Agent"
          copy={{
            showcaseTitle: "Four tools, no code.",
            showcaseDescription: "Firecrawl imports your posts. Pollar signs you in and holds your earnings. Supabase keeps the dashboard live. Solana settles every read.",
            pricingTitle: (
              <>
                Free for search.
                <br />
                Paid for AI.
              </>
            ),
            pricingDescription: "Readers and search engines see the start for free. The full post costs a few cents per read.",
            pauseTitle: (
              <>
                Your call,
                <br />
                post by post.
              </>
            ),
            activeDescription: "Turn the paywall on for the posts worth paying for. Turn it off any time.",
            pausedDescription: "Paywall on. Agents pay per read from now.",
            buttonLabel: "Gate it",
            buttonPressedLabel: "Gated",
          }}
        />
        <div className="grid gap-2.5 bg-[#eeeeeb] p-2 pt-0 sm:gap-3 sm:p-3 sm:pt-0 md:grid-cols-3">
          <BentoPanel title="Your real posts" body="Firecrawl imports what you already wrote. Nothing is rewritten or generated.">
            <div className="flex flex-col gap-1.5">
              {[
                ["How I cut build time in half", "yourblog.com"],
                ["The pricing page teardown", "yourblog.com"],
              ].map(([h, src]) => (
                <div key={h} className="rounded-[9px] border border-black/[0.1] bg-white/70 px-3 py-2">
                  <div className="text-[14px] font-medium tracking-[-0.02em]">{h}</div>
                  <div className="text-[11px] text-zinc-500">imported from {src}</div>
                </div>
              ))}
            </div>
          </BentoPanel>
          <BentoPanel title="Agents find you" body="Every gated post is listed in /llms.txt and a catalog agents read, with its price per read.">
            <pre className="mono overflow-hidden rounded-[10px] bg-zinc-950 p-3 text-[11px] leading-relaxed text-white/85">
              {`GET /api/p/build-time/buy
← 402 Payment Required
  0.05 USDC · solana
→ PAYMENT-SIGNATURE
← 200  markdown: "# How I cut…"`}
            </pre>
          </BentoPanel>
          <BentoPanel title="Reads, live" body="Every paid read shows up the moment the USDC lands on Solana.">
            <div className="flex flex-col gap-1.5">
              {[
                ["An AI agent", "paid over x402"],
                ["A reader", "paid with a link"],
              ].map(([who, via]) => (
                <div key={who} className="flex items-center justify-between rounded-[9px] border border-black/[0.1] bg-white/70 px-3 py-2 text-[13px]">
                  <span>
                    <span className="font-medium">{who}</span> <span className="text-zinc-500">{via}</span>
                  </span>
                  <span className="rounded-full bg-[#edff00] px-2 py-0.5 text-[10px] font-semibold text-black">+$0.05</span>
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
