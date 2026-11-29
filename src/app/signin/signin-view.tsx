"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AsciiField } from "@/components/ascii-field";
import { SolanaLogo, UsdcLogo } from "@/components/brand-logos";
import { GradientBackground } from "@/components/gradient-surface";
import { APP_NAME } from "@/lib/config";
import { kindDefaults } from "@/lib/gradient-engine";
import { useAccount } from "@/lib/pollar/useAccount";
import { PhantomLogo, usePhantomAdapter } from "@/components/phantom";

/** Only same-site paths are allowed as the place to land after sign-in. */
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/agents");

export default function SigninView() {
  const { isAuthenticated, openLogin, loginWithWallet } = useAccount();
  const phantom = usePhantomAdapter();
  const [phantomErr, setPhantomErr] = useState<string | null>(null);
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));

  useEffect(() => {
    if (isAuthenticated) router.replace(next);
  }, [isAuthenticated, next, router]);

  return (
    <div className="-mt-px grid min-h-svh md:grid-cols-2">
      {/* left: sign in */}
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Link href="/" className="text-[19px] font-semibold tracking-[-0.03em]">
          {APP_NAME}
        </Link>
        <div className="my-auto w-full max-w-sm py-16">
          <h1 className="text-[clamp(34px,4vw,46px)] font-semibold leading-[1] tracking-[-0.045em]">Sign in</h1>
          <p className="mt-3 text-[16px] text-ink/70">New here? The same button creates your account.</p>
          <button
            onClick={() => openLogin()}
            className="mt-8 min-h-12 w-full rounded-full bg-ink px-6 text-[15px] font-medium text-surface transition-colors duration-150 hover:bg-ink/85"
          >
            Continue
          </button>
          <p className="mt-4 text-[13px] text-muted">Email, Google, or a Solana wallet. Your Pollar account is also the card account your agents&rsquo; Visa cards come from.</p>
          {phantom ? (
            <div className="mt-6">
              <button
                onClick={() => {
                  setPhantomErr(null);
                  try {
                    loginWithWallet(phantom.type);
                  } catch (e) {
                    setPhantomErr((e as Error).message || "Phantom didn't sign in.");
                  }
                }}
                className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-line bg-surface px-6 text-[15px] font-medium transition-colors duration-150 hover:bg-sunk"
              >
                <PhantomLogo size={22} />
                Continue with Phantom
              </button>
              {phantomErr ? (
                <p role="alert" className="mt-2 text-[13px] text-alert">
                  {phantomErr}
                </p>
              ) : (
                <p className="mt-2 text-[13px] text-muted">Signs you in with your Phantom wallet. The same wallet signs the on-chain actions.</p>
              )}
            </div>
          ) : (
            <div className="mt-6">
              <a href="https://phantom.com/download" target="_blank" rel="noreferrer" className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-line bg-surface px-6 text-[15px] font-medium transition-colors duration-150 hover:bg-sunk">
                <PhantomLogo size={22} />
                Get Phantom to sign in
              </a>
              <p className="mt-2 text-[13px] text-muted">Signs you in with your Phantom wallet. The same wallet signs the on-chain actions.</p>
            </div>
          )}
          <div className="mt-10 border-t border-line pt-6 text-[13px] text-muted">
            <Link href="/" className="hover:text-ink">
              ← Back to the site
            </Link>
          </div>
        </div>
      </div>

      {/* right: dither + ASCII, divided from the left by a single line */}
      <GradientBackground
        defaults={kindDefaults("dither-field")}
        colors={["#ffcf8a", "#f6a19a", "#c9b7f2", "#f4f1ec"]}
        background="#f4f1ec"
        className="min-h-[420px] border-t border-ink/15 md:min-h-0 md:border-l md:border-t-0"
      >
        {/* ASCII sits in a soft ring: faint at the edges, clear behind the words */}
        <div
          className="pointer-events-none absolute inset-0 opacity-70 mix-blend-multiply"
          style={{
            maskImage: "radial-gradient(ellipse 70% 60% at 50% 50%, transparent 0%, transparent 28%, black 55%, transparent 92%)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 50%, transparent 0%, transparent 28%, black 55%, transparent 92%)",
          }}
        >
          <AsciiField />
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_45%_35%_at_50%_50%,rgba(239,238,234,0.85),transparent_75%)]" />
        <div className="relative flex h-full min-h-[420px] flex-col items-center justify-center p-8 text-center sm:p-12">
          <h2 className="max-w-md text-balance text-[clamp(34px,4.4vw,58px)] font-semibold leading-[0.98] tracking-[-0.05em] text-ink">
            Your agents shop. Your card stays home.
          </h2>
          <p className="mt-4 inline-flex items-center gap-2 text-[15px] font-medium text-ink/80">
            <UsdcLogo size={18} /> USDC on <SolanaLogo size={18} /> Solana
          </p>
        </div>
      </GradientBackground>
    </div>
  );
}
