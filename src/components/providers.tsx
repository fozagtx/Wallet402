"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { PollarProvider } from "@pollar/react";
import "@pollar/react/styles.css";
import { solanaWalletStandardAdapters, type SolanaWalletStandardAdapter } from "@pollar/solana-wallet-standard-adapter";

const AdaptersContext = createContext<SolanaWalletStandardAdapter[]>([]);
export const useSolanaAdapters = () => useContext(AdaptersContext);

export function Providers({ children }: { children: ReactNode }) {
  // Pollar locks its client config at first render, and wallets are only
  // discoverable in the browser, so mount the provider after hydration.
  const [adapters, setAdapters] = useState<SolanaWalletStandardAdapter[] | null>(null);
  useEffect(() => {
    // Wallet extensions register on load; give them a beat.
    const t = setTimeout(() => setAdapters(solanaWalletStandardAdapters()), 150);
    return () => clearTimeout(t);
  }, []);

  // A Test-mode key (pub_testnet_…) puts Pollar's Solana on devnet.
  const apiKey = process.env.NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY;
  if (!apiKey) {
    return (
      <div className="mx-auto max-w-lg p-10 text-sm text-muted">
        Set <code className="num text-ink">NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY</code> in <code className="num">.env.local</code> to sign in.
      </div>
    );
  }
  if (!adapters) return null;

  return (
    <AdaptersContext.Provider value={adapters}>
      <PollarProvider client={{ apiKey, walletAdapters: adapters, oauthRedirectUri: `${window.location.origin}/signin` }}>
        {children}
      </PollarProvider>
    </AdaptersContext.Provider>
  );
}
