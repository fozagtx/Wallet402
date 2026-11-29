/**
 * Squads v4 integration.
 *
 * Job: onchain spending limits. Wallet402 deploys no smart contract
 * of its own. Everything onchain is an existing, audited Solana
 * program. Squads v4 holds the agents money in a multisig vault.
 * Each agent may pull up to a set amount a day, week or month, only
 * into its own wallet. Over the limit Solana refuses
 * (SpendingLimitExceeded). Pulling to any other wallet is refused
 * too (InvalidDestination).
 *
 * Program: SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf
 * (devnet and mainnet).
 *
 * Entry points exported here: build the create, fund and limit
 * transactions, read a limit, read the vault balance. The dashboard
 * signs them with the linked wallet. scripts/squads-e2e.mts runs
 * the whole flow on devnet with the app own code.
 */
export {
  connection,
  signAndSend,
  buildCreateWallet,
  buildFundVault,
  buildAddLimit,
  buildRemoveLimit,
  readLimit,
  vaultBalance,
} from "@/lib/squads";
