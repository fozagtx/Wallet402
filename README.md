![Wallet402 dashboard: one agent spend account and one group spend account]

<img width="1280" height="745" alt="image" src="https://github.com/user-attachments/assets/4c14f62c-bff8-48ce-88af-5cadb5df580b" />


<img src="src/app/icon.svg" width="64" height="64" alt="Wallet402 logo">

# Wallet402

Spending cards for AI agents. Each agent gets its own Solana wallet and a budget, pays in USDC over x402, and gets a Visa card for exactly what it paid. You run the whole fleet from one dashboard.

**Live:** [getwallet402.vercel.app](https://getwallet402.vercel.app) (test mode) · **Agent skill:** [/skill.md](https://getwallet402.vercel.app/skill.md) · **Agent tool:** [/agent.mjs](https://getwallet402.vercel.app/agent.mjs)

## What is it?

| Part | What it does | Mode |
|---|---|---|
| **Dashboard** | The fleet: every agent, its wallet, limits, orders, cards | Test |
| **Groups** | A group for a team, a project, or an environment; each agent keeps its own spend account and limits | Test |
| **Agent tool** | `onboard`, `budget`, `topup`, `buy`, `cards`, from the agent's own machine | Test |
| **Agent API** | `claim`, `me`, `cards`, `pay`, `ack` | Test |
| **Cards** | Pollar issues a Visa for exactly the paid amount | Test: paid orders wait as paid |
| **Onchain limits** | Squads v4: each agent may pull up to $N a day, week or month, into its own wallet | Test and Live |
| **Sign in** | Email, or Phantom with Sign In With Solana | Test |

![One agent, one spend account: cards stacked behind each other]

![A group spend account: cards fanned out]
<img width="1280" height="745" alt="image" src="https://github.com/user-attachments/assets/3a20c3b5-c319-4efa-8177-4c803eb28920" />


![Sign in with Phantom]
<img width="1280" height="745" alt="image" src="https://github.com/user-attachments/assets/5849766e-d4b6-4162-9ff9-2556b6d1f6fd" />


## Social banner

![Wallet402 social banner: Spending cards for AI agents] <img width="1200" height="630" alt="image" src="https://github.com/user-attachments/assets/4c882a2f-f528-49e8-9a16-08b7ca6759ca" />


This is the image social media shows when a link to the site is shared. The file is public/readme-social-banner.png. Download it from there.

## Why use it?

Agents can decide what to buy. Paying is the risky part: hand an agent your card and it can spend your whole credit line, the number ends up in its logs, and stopping it means cancelling your card.

**Your money stays with you.** The agent pays your wallet directly. Wallet402 holds zero keys and zero money.

**Card numbers stay locked.** Your browser locks each card to the agent's own key (X25519 + AES 256 GCM, bound to the order). The server keeps the locked copy and deletes it once the agent has opened it.

**One card per purchase,** capped at its own amount.

## How it works

```text
 You (dashboard)                                  Agent (its own machine)
 ───────────────                                  ───────────────────────
 Agents → New agent: logo, limits → setup code ─▶ npm run agent -- onboard --claim W4-XXXX-XXXX
                                                  creates its own Solana wallet (OWS) and card key,
                                                  trades the code for an API key

                                                  buyCard({ amount: "5.00" })
            limits checked in one locked step: paused? per card? per period? total?
              ├─ over a limit or paused ──────▶ refused, told how much is left
              ├─ over your "ask me" amount ───▶ waits for your OK at the top of Cards
              └─ otherwise ───────────────────▶ pays 5 USDC over x402, settled on Solana
 Cards (your open tab):
   Pollar issues a $5 Visa, revealed on your device,
   locked to the agent's key ─────────────────────▶ the agent key opens it
```

## Integrations

Each integration has its own file. Open it to see the job, the keys it needs, and the entry points.

| Tool | Job | File |
|---|---|---|
| **Pollar** | Sign in, your wallet, and the Visa cards in Live (`issueCard`, `revealCardSecrets`) | [pollarIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/pollarIntegration.ts) |
| **Supabase** | Agents, limits, orders, history; live updates to the dashboard | [supabaseIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/supabaseIntegration.ts) |
| **Squads v4** | Onchain spending limits through the Squads program `SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf` | [squadsIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/squadsIntegration.ts) |
| **Solana** | USDC payments over x402, settled on Solana | [solanaIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/solanaIntegration.ts) |
| **Phantom** | Connect Phantom to sign the onchain actions, and sign in with Phantom | [phantomIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/phantomIntegration.ts) |
| **Agent** | The agent tool and the Agent API: onboard with a setup code, budget, topup, buy, cards | [agentIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/agentIntegration.ts) |
| **DeFi** | The money side: Squads vault, USDC over x402 on Solana, Visa for exactly the paid amount | [defiIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/defiIntegration.ts) |
| **Agentic** | The agent side: the agent tool, the Agent API, buying inside set limits with no owner watching | [agenticIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/agenticIntegration.ts) |
| **Solana app** | How all six tools combine into one commerce flow: sign in, vault limits, USDC payment, Visa card | [solanaAppIntegration.ts](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/solanaAppIntegration.ts) |

## Spend controls

| Control | What it does |
|---|---|
| **Per card, per period, in total** | For example "$20 every 5 days". Checked in one SQL call that locks the agent, so two purchases at once cannot both slip under a limit. Editable any time on the agent page. |
| **Ask me first** | Purchases over an amount you set wait for your OK at the top of **Cards**. |
| **Pause** | Pause an agent and it cannot buy anything; anything it was waiting on is cancelled at once. |
| **Onchain limit** | A hard cap Solana enforces itself, through Squads. See the Squads integration above. |
| **Groups and logos** | Group agents; each shows its logo (Claude Code, Codex, Grok, Muse, Cursor, Copilot). |
| **History** | Every change: who, what, when. The log grows by appends. The database refuses edits. |
| **Webhooks** | Optional, signed (`Wallet402-Signature: t=…,v1=HMAC SHA256`), for approvals, rejections and ready cards. |

## Onchain limits with Squads

Wallet402 deploys zero contracts. Everything onchain is an existing, audited Solana program.

* **Spending limits: Squads v4** `SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf` (devnet and mainnet). Your Squads wallet holds the agents money. Each agent may pull up to $N a day, week or month, into its own wallet. Over the limit Solana refuses (`SpendingLimitExceeded`); to any other wallet too (`InvalidDestination`).
* **Payments: SPL Token + the x402 facilitator.** The agent's exact USDC transfer; the facilitator settles it and pays the fee.
* **Wallets: System and SPL Token programs.** The agents wallets and yours.

**In the dashboard** (you stay signed in with email; your Solana wallet is linked to sign):

1. **Cards → Onchain wallet → Add Phantom** (or Solflare / Backpack), then **Create**. In Phantom, turn on Testnet mode for devnet.
2. **Add USDC** to it.
3. On an agent's page: **Onchain limit → $5 a week → Set on Solana**. The same approval opens the agent's USDC account and gives it 0.01 SOL for fees.

**The agent** pulls its allowance: `npm run agent -- topup --wallet <name> --amount 2`.

`scripts/squads-e2e.mts` runs all of it on devnet with the app's own code: create, fund, $3 a week, pull $2 (goes through), pull $2 more (refused by Solana).

## Test and Live

| | Test | Live |
|---|---|---|
| **Network** | Solana devnet | Mainnet |
| **Money** | Test USDC | Mainnet USDC |
| **Cards** | Paid orders wait as **paid** | Real cards are issued |
| **Pollar keys** | Test keys, Cards off | Live keys, Cards on |
| **Data** | Test data | Real money, separate database |

## Demo in 2 minutes

1. Sign in at https://getwallet402.vercel.app → **Agents → New agent** → pick its logo.
2. Copy the message it shows and paste it into Claude Code, OpenCode or any coding agent, in any folder.
3. The agent downloads the tool from the site and connects:

```bash
curl -fsSL https://getwallet402.vercel.app/agent.mjs -o wallet402.mjs
node wallet402.mjs onboard --claim W4-XXXX-XXXX --wallet demo
```

4. Send the printed address devnet USDC (faucet.circle.com → Solana Devnet), then ask the agent to buy:

```bash
node wallet402.mjs buy --wallet demo --amount 1 --purpose "Domain renewal"
```

**Cards** shows the order as paid, with its Solana transaction. Ask for more than the limit and the agent gets a refusal with how much is left.

The wallet agents pay into needs a devnet USDC account before the first payment; any faucet transfer to it creates one.

## Install

Requires Node.js 22+.

```bash
git clone https://github.com/fozagtx/Wallet402.git
cd Wallet402
npm install
cp .env.example .env.local   # fill in the keys
npm run dev
```

1. In the Supabase SQL Editor, run the files in `supabase/migrations/` in order: `0001_init.sql`, `0002_spending_period.sql`, `0003_agent_brand.sql`, `0004_squads.sql`.
2. In the Pollar dashboard (Test mode = devnet), under Developers → Websites, add your site to **Allowed origins** and `/signin` to **Allowed redirect URIs**. Use the `sec_testnet_…` key as `POLLAR_SECRET_KEY`.
3. Sign in, then **Agents → New agent** and onboard it as in the demo, with `WALLET402_URL=http://localhost:3000`.

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY` | Yes | Pollar publishable key (`pub_testnet_...`) |
| `POLLAR_SECRET_KEY` | Yes | Pollar secret key, server side (`sec_testnet_...`) |
| `NEXT_PUBLIC_RPC_URL` | Yes | Solana RPC, devnet by default |
| `NEXT_PUBLIC_USDC_MINT` | Yes | Devnet USDC mint |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Realtime broadcast; every table is closed to it |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server side |
| `NEXT_PUBLIC_SITE_URL` | No | Public URL, used in links the API hands agents; defaults to the request origin |
| `X402_FACILITATOR_URL` | No | x402 facilitator that pays agents' transaction fees; defaults to https://www.x402.org/facilitator |
| `NEXT_PUBLIC_CARD_LIMIT_FREQUENCY` | No | How each card's limit is sent to Pollar; defaults to `allTime` |
| `NEXT_PUBLIC_CARD_LIMIT_UNIT` | No | Limit units sent to Pollar; defaults to `dollars` |

Keep keys in `.env.local` and in Vercel.

## Agent commands

Agents don't need this repo. The site serves the tool as one file, `/agent.mjs` (Node 20+); [`/skill.md`](https://getwallet402.vercel.app/skill.md) tells the agent how to use it. The server side of the tool and the API lives in the [Agent integration](https://github.com/fozagtx/Wallet402/blob/main/src/lib/integrations/agentIntegration.ts).

```bash
node wallet402.mjs onboard --claim W4-XXXX-XXXX --wallet travel-booker   # connect with the setup code
node wallet402.mjs budget  --wallet travel-booker                        # limits, spend, what's left, balance
node wallet402.mjs topup   --wallet travel-booker --amount 2             # pull $2 within the onchain limit
node wallet402.mjs buy     --wallet travel-booker --amount 5 --purpose "Domain renewal"
node wallet402.mjs cards   --wallet travel-booker                        # its orders
```

The agent's key stays on its machine in `~/.wallet402/keys/`, and its API key in `~/.wallet402/<wallet>.json`. Rebuild the file after changing the agent code: `npm run agent:bundle`.

## Agent API

Send `Authorization: Bearer <api key>`.

| Endpoint | What it does |
|---|---|
| `POST /api/v1/agents/claim` | Trade the setup code for an API key |
| `GET /api/v1/me` | Limits, spend, what's left, balance, onchain allowance |
| `POST /api/v1/cards` | Create an order; 201 / 202 / 403 |
| `GET\|POST /api/v1/cards/:id/pay` | x402: 402 with what to pay, or settle `PAYMENT-SIGNATURE` |
| `GET /api/v1/cards/:id` | The order; once ready, the locked card |
| `POST /api/v1/cards/:id/ack` | Card opened: delete the locked copy |

The claim body: `{ claim_code, wallet_address, seal_public_key, webhook_url? }`. The cards body: `{ amount_usd, purpose }`, optional `Idempotency-Key`.

## Important limits

* Cards are issued from your open dashboard tab, because Pollar's card calls need your own session.
* Pollar types `issueCard`'s `limit` without units; Wallet402 sends dollars, all time (`NEXT_PUBLIC_CARD_LIMIT_UNIT`, `NEXT_PUBLIC_CARD_LIMIT_FREQUENCY`). To confirm with Pollar.
* Pollar has no freeze call; each card is capped at its own amount.
* Squads periods are a day, week or month; "every 5 days" is enforced by Wallet402's own limit check.

## Update

```bash
git pull && npm install && npm run build
```

Pushing to `main` deploys to Vercel.

## Remove

Delete the Vercel project and the Supabase project, and revoke the Pollar keys.

## Development

```bash
npx tsc --noEmit
npm run lint
npm test                                       # unit tests: limits, sealing, OWS signing, x402 checks
SCRATCH_DB_URL=postgres://… npm run test:sql   # the spend policy on a scratch Postgres (all migrations)
npm run build
```
