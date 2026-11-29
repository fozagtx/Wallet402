"use client";

import { useCallback } from "react";
import { usePollar } from "@pollar/react";

/** The signed-in Pollar user: Solana wallet, sign-in modal, and fetch with the Pollar token. */
export function useAccount() {
  const pollar = usePollar();
  const solanaWallet = pollar.wallets?.find((w) => w.chain === "SOLANA") ?? (pollar.wallet?.chain === "SOLANA" ? pollar.wallet : null);

  /** fetch with the Pollar access token, which the server verifies with Pollar. */
  const authedFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const state = pollar.getClient().getAuthState();
      if (state.step !== "authenticated") throw new Error("Sign in first.");
      const headers = new Headers(init?.headers);
      headers.set("x-pollar-token", state.session.token.accessToken);
      return fetch(url, { ...init, headers });
    },
    [pollar],
  );

  return {
    address: solanaWallet?.address ?? null,
    isAuthenticated: pollar.isAuthenticated,
    openLogin: pollar.openLoginModal,
    /** Sign in with a wallet adapter directly, e.g. `loginWithWallet("solana:Phantom")`: Pollar runs SIWS against it. */
    loginWithWallet: (provider: string) => pollar.login({ provider }),
    logout: pollar.logout,
    sendPayment: pollar.sendPayment,
    authedFetch,
  };
}
