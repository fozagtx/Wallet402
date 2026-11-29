/**
 * Phantom integration.
 *
 * Job: connect Phantom so it can sign the onchain actions: create
 * the Squads wallet, set limits, add USDC. Your keys never leave
 * Phantom. Sign in with Phantom runs Sign In With Solana through
 * the Pollar login, using the Phantom adapter.
 *
 * The adapter id is solana:Phantom. Its own icon is used when
 * Phantom is installed. When it is not installed the bundled logo
 * is shown instead, with a link to get Phantom.
 *
 * Entry points exported here: the adapter lookup and logo, plus
 * the connect components. Solflare and Backpack connect through the
 * same link wallet flow on the Cards page.
 */
export { usePhantomAdapter, PhantomLogo } from "@/components/phantom";
export { LinkWallet, PhantomConnect, OnchainWallet, OnchainLimit } from "@/components/onchain";
