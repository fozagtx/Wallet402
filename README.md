# Pennypay

Full spend management & virtual Visa cards for AI agents. Pay USDC on Solana, get a real Visa card number in ~60 seconds.

Each agent gets its own Open Wallet Standard wallet and a budget. It pays over x402 in one Solana transaction, with no custody, and gets a Visa card from your Pollar card account, inside limits you set. 5 USDC = a $5 card.

Live: https://pennypay.vercel.app (Solana devnet, test USDC only)

## Why

Agents can already decide what to buy. Paying is the risky part: give an agent your card number and it can spend your whole credit line, the number ends up in its logs, and stopping it means cancelling your card. Pennypay gives each agent its own wallet with hard limits and a fresh card for each purchase, and gives you one dashboard to run the fleet.

## How it works

```text
 Operator (dashboard)                         Agent (its own machine)
 ────────────────────                         ───────────────────────
 New agent: limits + claim code  ──────────▶  npm run agent -- onboard --claim PP-XXXX-XXXX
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

- **No custody.** The agent's wallet pays your address directly (your Pollar wallet, or your card account's Solana deposit address if it has one). Pennypay holds no keys and no money.
- **Card numbers never touch the server in the clear.** Your browser reveals the card through Pollar and seals it (X25519, HKDF-SHA256, AES-256-GCM, bound to the order) to the agent's own key. The server stores ciphertext and deletes it once the agent acknowledges.
- **One card per purchase.** Each card's Pollar limit equals its order, so a card can't be reused for more.

## Spend controls

| Control | How |
|---|---|
| Limits per card, per 24 hours, lifetime | Checked in `create_card_order`, which locks the agent row: concurrent orders can't both slip under a cap. Over a limit: 403 with the amount left. |
| Approval queue | Orders over a threshold wait for you. Approval re-checks the limits; the agent hears over a signed webhook. |
| Kill switch | Suspend an agent and its next request gets 403. Its orders waiting for approval or payment are cancelled in the same transaction. |
| Agent groups | Organise the fleet by purpose, owner or environment; filter the fleet by group. |
| Wallet top-ups | Each agent's page shows its address, balance and a Solana Pay QR code. |
| Audit log | Every change: who, when, IP and user agent. Append-only (a trigger refuses edits), searchable. |
| Webhooks | `Pennypay-Signature: t=…,v1=HMAC-SHA256("<t>.<body>")` for approvals, rejections, cancellations and ready cards. |

## The stack and what each part does

| Tool | Job |
|---|---|
| **Pollar** | Operator sign-in, KYC once as the cardholder, `issueCard` with a per-card limit, `revealCardSecrets` on the device |
| **Solana + x402** | Agents pay exact USDC from their own wallet; the facilitator pays the fee, so agents need no SOL |
| **Open Wallet Standard** | Each agent's encrypted Solana wallet; signs every payment |
| **Supabase** | Agents, limits, orders, audit log; realtime updates to the dashboard and the card desk |

## Run it

Requires Node.js 22 or newer.

```bash
git clone https://github.com/fozagtx/Pennypay.git
cd Pennypay
npm install
cp .env.example .env.local   # fill in the keys
npm run dev
```

1. Run `supabase/migrations/0001_init.sql` in the Supabase SQL Editor. On the project that held the earlier invoice schema it drops those tables and keeps `profiles`.
2. In the Pollar dashboard (Test mode = devnet): add your site under Developers > Websites (allowed origins and redirect URIs), use the `sec_testnet_…` key for `POLLAR_SECRET_KEY`, and turn on **Cards**.
3. Sign in, open **Cards**, and set up your card account (KYC). Paid orders wait in the queue until Pollar can issue cards.
4. **Fleet > New agent**, then on the agent's machine:

```bash
PENNYPAY_URL=http://localhost:3000 npm run agent -- onboard --claim PP-XXXX-XXXX --wallet travel-booker
# fund the printed address with devnet USDC (faucet.circle.com, Solana devnet)
npm run agent -- buy --wallet travel-booker --amount 5 --purpose "Domain renewal"
```

Keep the dashboard open while agents buy: the card desk in your tab issues paid orders.

## Agent SDK

```ts
import { Pennypay } from "./sdk/pennypay.ts";

const agent = await Pennypay.onboard({ claimCode: "PP-XXXX-XXXX", wallet: "travel-booker" }); // first run
// later: const agent = Pennypay.load({ wallet: "travel-booker" });

const card = await agent.buyCard({ amount: "5.00", purpose: "Domain renewal" });
// { number, cvc, exp_month, exp_year, last4, order_id }

await agent.budget();                                   // limits, spend, what's left, balance
agent.verifyWebhook(req.headers["pennypay-signature"], rawBody);
```

Agents that read instructions can start from [`/skill.md`](https://pennypay.vercel.app/skill.md). The OWS vault is `~/.ows` (or `OWS_VAULT_PATH`) and the agent's config, with its API key and card key, is `~/.pennypay/<wallet>.json` (or `PENNYPAY_CONFIG`); on ephemeral runtimes, put both on persistent storage.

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
- Pollar's SDK types `issueCard`'s `limit` as `{ amount, frequency }` without units. Pennypay sends dollars and `allTime` by default (`NEXT_PUBLIC_CARD_LIMIT_UNIT`, `NEXT_PUBLIC_CARD_LIMIT_FREQUENCY`); confirm with Pollar.
- Pollar's `fundCard` funds card collateral from a Stellar wallet. Agents' payments land on your pay-to address; point it at the card account's Solana deposit address if Pollar offers one, otherwise top up the collateral yourself.
- The SDK has no freeze call yet, so an issued card can't be frozen from Pennypay; each card is capped at its own value instead.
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
