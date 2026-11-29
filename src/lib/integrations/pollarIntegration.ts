/**
 * Pollar integration.
 *
 * Job: sign in, your wallet, and the Visa cards. Pollar verifies the
 * sign in token on the server, and in Live it issues the card and
 * reveals the card secrets to the dashboard tab that owns the order.
 *
 * Env: POLLAR_SECRET_KEY (server only), NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY
 * is read by the Pollar provider on the client. In the Pollar dashboard
 * (Test mode = devnet) add your site to Allowed origins and /signin to
 * Allowed redirect URIs.
 *
 * Entry points exported here: server token checks and the client
 * account hook. The provider itself lives in src/components/providers.tsx.
 * The hook returns loginWithWallet, which signs in with a wallet
 * adapter directly, for example loginWithWallet("solana:Phantom").
 */
export { verifyPollarToken, requireSession, Unauthorized } from "@/lib/pollar/server";
export { useAccount } from "@/lib/pollar/useAccount";
