# Wallet402

Spending cards for AI agents. Pay USDC on Solana, get a real Visa card number in ~60 seconds.

Each agent gets its own Open Wallet Standard wallet and a budget. It pays over x402 in one Solana transaction, with no custody, and gets a Visa card from your Pollar card account, inside limits you set. 5 USDC = a $5 card.

Live: https://getwallet402.vercel.app (Solana devnet, test USDC only)

## Why

Agents can already decide what to buy. Paying is the risky part: give an agent your card number and it can spend your whole credit line, the number ends up in its logs, and stopping it means cancelling your card. Wallet402 gives each agent its own wallet with hard limits and a fresh card for each purchase, and gives you one dashboard to run the fleet.

## How it works

```text
 Operator (dashboard)                         Agent (its own machine)
 ────────────────────                         ───────────────────────
 New agent: limits + claim code  ──────────▶  npm run agent -- onboard --claim W4-XXXX-XXXX
                                              creates its OWS Solana wallet + X25519 card key
                                              trades the code for an API key

                                              buyCard({ amount: "5.00" })
                                              POST /api/v1/cards
             policy engine (one locked SQL call): suspended? per card? 24 h? lifetime?
               ├─ over a limit / suspended ──▶ 403, with what's left
               ├─ over the approval threshold ▶ 202, waits in your Approvals queue
               └─ otherwise ────────────────▶ 201, pay over x402
                                              GET  …/pay  ◀── 402: 5.00 USDC to your pay-to
                                              POST …/pay  ──▶ PAYMENT-SIGNATURE (signed by OWS)
             facilitator settles on Solana, server reads it back on chain ─▶ paid
 Card desk (your signed-in tab):
   Pollar issueCard (limit = $5, all time)
   revealCardSecrets on your device
   seal to the agent's X25519 key ──────────▶  GET /api/v1/cards/:id → opens it, acks
                                              { number, cvc, exp_month, exp_year }
```

- **No custody.** The agent's wallet pays your address directly (your Pollar wallet, or your card account's Solana deposit address if it has one). Wallet402 holds no keys and no money.
- **Card numbers never touch the server in the clear.** Your browser reveals the card through Pollar and seals it (X25519, HKDF-SHA256, AES-256-GCM, bound to the order) to the agent's own key. The server stores ciphertext and deletes it once the agent acknowledges.
- **One card per purchase.** Each card's Pollar limit equals its order, so a card can't be reused for more.

## Spend controls

| Control | How |
|---|---|
| Limits per card, per period (e.g. $20 every 5 days), lifetime | Checked in `create_card_order`, which locks the agent row: concurrent orders can't both slip under a cap. Over a limit: 403 with the amount left. Editable any time from the agent's page. |
| On-chain limit (Squads) | A hard cap Solana enforces itself: the agent can only pull up to $N a day/week/month from your Squads vault, only into its own wallet. See below. |
| Approval queue | Orders over a threshold wait for you at the top of the Cards page. Approval re-checks the limits; the agent hears over a signed webhook. |
| Kill switch | Suspend an agent and its next request gets 403. Its orders waiting for approval or payment are cancelled in the same transaction. |
| Agent groups | Organise the fleet by purpose, owner or environment; filter the fleet by group. |
| Wallet top-ups | Each agent's page shows its address, balance and a Solana Pay QR code. |
| Audit log | Every change: who, when, IP and user agent. Append-only (a trigger refuses edits), searchable. |
| Webhooks | `Wallet402-Signature: t=…,v1=HMAC-SHA256("<t>.<body>")` for approvals, rejections, cancellations and ready cards. |

## On-chain limits with Squads (no contract of our own)

Wallet402 deploys **no smart contract**. Everything on-chain is an existing, audited Solana program:

| On-chain piece | Program | What it does here |
|---|---|---|
| Spending limits | **Squads v4** (`SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf`, on devnet and mainnet) | Your Squads wallet holds the agents' money. Each agent gets a SpendingLimit: up to $N per day/week/month, only into its own wallet. Going over is refused by Solana (`SpendingLimitExceeded`), a wrong destination too (`InvalidDestination`). |
| Payments | SPL Token + the **x402 facilitator** | The agent's exact USDC transfer, settled by the facilitator, which pays the fee. |
| Wallets | System / SPL Token | Agent wallets (OWS) and your wallet. |

In the dashboard: **Cards → On-chain wallet → Add Phantom (or Solflare) → Create**, then **Add USDC**. On an agent's page: **On-chain limit → $5 a week → Set on Solana** (the same approval opens the agent's USDC account and gives it 0.01 SOL for fees). You stay signed in with email; the Solana wallet is linked only to sign.

The agent pulls its allowance with `npm run agent -- topup --wallet <name> --amount 2`. `scripts/squads-e2e.mts` runs the whole thing on devnet with the app's own code: create, fund, limit $3/week, pull $2 (works), pull $2 more (refused by Solana).

## Test and Live

Test mode (this deployment) runs on Solana devnet with test USDC; everything works except the card itself, because Pollar's card provider exists only in Live. Live is a separate deployment with Live Pollar keys, mainnet USDC, a mainnet x402 facilitator and its own database, so test data never mixes with real money.

## Demo in 2 minutes

```bash
# 1. Dashboard: Agents → New agent → pick its logo → copy the setup code
WALLET402_URL=https://getwallet402.vercel.app npm run agent -- onboard --claim W4-XXXX-XXXX --wallet demo
# 2. Fund it with devnet USDC at faucet.circle.com (Solana Devnet), then:
WALLET402_URL=https://getwallet402.vercel.app npm run agent -- budget --wallet demo
WALLET402_URL=https://getwallet402.vercel.app npm run agent -- buy --wallet demo --amount 1 --purpose "Domain renewal"
# 3. The order appears in Cards as paid, with its Solana transaction; over a limit, the agent is told no.
```

Your pay-to wallet needs a devnet USDC account before the first payment (any faucet transfer to it creates one).

## The stack and what each part does

| Tool | Job |
|---|---|
| **Squads v4** | On-chain spending limits (existing program; nothing deployed by us) |
| **Pollar** | Operator sign-in, KYC once as the cardholder, `issueCard` with a per-card limit, `revealCardSecrets` on the device |
| **Solana + x402** | Agents pay exact USDC from their own wallet; the facilitator pays the fee, so agents need no SOL |
| **Open Wallet Standard** | Each agent's encrypted Solana wallet; signs every payment |
| **Supabase** | Agents, limits, orders, audit log; realtime updates to the dashboard and the card desk |

## Run it

Requires Node.js 22 or newer.

```bash
git clone https://github.com/fozagtx/Wallet402.git
cd Wallet402
npm install
cp .env.example .env.local   # fill in the keys
npm run dev
```

1. Run `supabase/migrations/0001_init.sql` in the Supabase SQL Editor. On the project that held the earlier invoice schema it drops those tables and keeps `profiles`.
2. In the Pollar dashboard (Test mode = devnet): add your site under Developers > Websites (allowed origins and redirect URIs), use the `sec_testnet_…` key for `POLLAR_SECRET_KEY`, and turn on **Cards**.
3. Sign in, open **Cards**, and set up your card account (KYC). Paid orders wait in the queue until Pollar can issue cards.
4. **Fleet > New agent**, then on the agent's machine:

```bash
WALLET402_URL=http://localhost:3000 npm run agent -- onboard --claim W4-XXXX-XXXX --wallet travel-booker
# fund the printed address with devnet USDC (faucet.circle.com, Solana devnet)
npm run agent -- buy --wallet travel-booker --amount 5 --purpose "Domain renewal"
```

Keep the dashboard open while agents buy: the card desk in your tab issues paid orders.

## Agent SDK

```ts
import { Wallet402 } from "./sdk/wallet402.ts";

const agent = await Wallet402.onboard({ claimCode: "W4-XXXX-XXXX", wallet: "travel-booker" }); // first run
// later: const agent = Wallet402.load({ wallet: "travel-booker" });

const card = await agent.buyCard({ amount: "5.00", purpose: "Domain renewal" });
// { number, cvc, exp_month, exp_year, last4, order_id }

await agent.budget();                                   // limits, spend, what's left, balance
agent.verifyWebhook(req.headers["wallet402-signature"], rawBody);
```

Agents that read instructions can start from [`/skill.md`](https://getwallet402.vercel.app/skill.md). The OWS vault is `~/.ows` (or `OWS_VAULT_PATH`) and the agent's config, with its API key and card key, is `~/.wallet402/<wallet>.json` (or `WALLET402_CONFIG`); on ephemeral runtimes, put both on persistent storage.

## API

Agent endpoints take `Authorization: Bearer ppk_test_…`.

| Endpoint | |
|---|---|
| `POST /api/v1/agents/claim` | `{ claim_code, wallet_address, seal_public_key, webhook_url? }` → API key |
| `GET /api/v1/me` | Limits, spend, what's left, wallet balance |
| `POST /api/v1/cards` | `{ amount_usd, purpose }`, optional `Idempotency-Key` → 201 / 202 / 403 |
| `GET\|POST /api/v1/cards/:id/pay` | x402: 402 with the requirement, or settle `PAYMENT-SIGNATURE` |
| `GET /api/v1/cards/:id` | The order; when `ready`, `card.sealed` |
| `POST /api/v1/cards/:id/ack` | Opened: delete the sealed copy |

## Limits and open questions

- Devnet only: test USDC, and Pollar's test-mode cards.
- Pollar's SDK types `issueCard`'s `limit` as `{ amount, frequency }` without units. Wallet402 sends dollars and `allTime` by default (`NEXT_PUBLIC_CARD_LIMIT_UNIT`, `NEXT_PUBLIC_CARD_LIMIT_FREQUENCY`); confirm with Pollar.
- Pollar's `fundCard` funds card collateral from a Stellar wallet. Agents' payments land on your pay-to address; point it at the card account's Solana deposit address if Pollar offers one, otherwise top up the collateral yourself.
- The SDK has no freeze call yet, so an issued card can't be frozen from Wallet402; each card is capped at its own value instead.
- Cards are issued from the operator's open dashboard tab, because Pollar's card calls need the operator's own session.

## Development

```bash
npx tsc --noEmit
npm run lint
npm test                                                # unit tests, sealing, OWS signing against the x402 checks
SCRATCH_DB_URL=postgres://… npm run test:sql            # the spend policy, on a scratch Postgres
npm run build
```

Pushing to `main` deploys to Vercel.
