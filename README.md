# TalkTuapay

Sell what you know at the speed of thought: say what you're good at, link your past work, and sell the product to people and AI agents for USDC on Solana.

Live: https://talktuapay.vercel.app (Solana devnet, test USDC only)

## What is it?

TalkTuapay turns a spoken skill into a digital product (a guide, checklist, template or prompt pack) and sells it. It is built from five parts:

- **Voice** hears what you want to make and reads the finished product back. ElevenLabs speech-to-text and text-to-speech. Optional; without it, the browser's own speech is used.
- **Reader** reads your portfolio, repos, posts and case studies. Firecrawl with a fixed JSON schema. Required.
- **Agent** writes the product only from what the Reader found, and every section cites the page it came from. OpenServ SERV running Claude. Required.
- **Payments** signs people in, holds the seller's payout wallet, and moves USDC on Solana. Pollar for people, x402 for AI agents. Required.
- **Store** keeps products, sources and sales, and shows each sale live. Supabase. Required.

You stay in charge. Nothing is listed until you hear it read back and confirm.

## How it works

```text
                        YOU SPEAK
  "Turn my landing page process into a checklist, twenty-five dollars"
                            |
                            v
                AGENT: skill, format, price
                            |
                            v
            READER: your past work (1-5 links)
                            |
                            v
        AGENT writes sections from those pages only
        (a section that cites nothing real is dropped)
                            |
                            v
        VOICE READS IT BACK -> you say "confirm"
                            |
                            v
                  LISTED on /market and /p/<slug>
                 |                          |
                 v                          v
      person buys (Pollar)        AI agent buys (x402)
                 |                          |
                 +------------+-------------+
                              |
                              v
     server reads the transfer on Solana, checks price + wallet
                              |
                              v
           buyer gets the product, seller sees the sale live
```

A purchase unlocks only when the exact price reaches the seller's payout wallet after the product was listed. A wrong amount unlocks nothing and is recorded. Reusing a transaction is refused.

## Why use it?

- Package what you already know without writing it from scratch.
- Buyers see which real pages each section came from.
- One product page works for people, and the same product is sold to AI agents over x402.
- Sales land in USDC on Solana and show up the moment they settle.

How good a product is depends on the pages you link. Thin material produces fewer sections and a warning, never filler.

## Install

Requires Node.js 22 or newer.

```bash
git clone https://github.com/fozagtx/Talktuapay.git
cd Talktuapay
npm install
cp .env.example .env.local   # then fill in the keys
```

Create the database: open your Supabase project's SQL Editor, paste `supabase/migrations/0001_init.sql`, and run it.

In the Pollar dashboard (Test mode is Solana devnet), under Developers > Websites:

- **Allowed origins:** your site, for example `http://localhost:3000` and your deployed URL.
- **Allowed redirect URIs:** `<your site>/signin`. Google sign-in is refused until this list has an entry. Email sign-in works without it.

Also enable Solana and add the devnet USDC mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` under Wallets > Tokens.

## Quick start

```bash
npm run dev
```

Open http://localhost:3000, sign in, then:

```text
1. Products -> New product -> tap the orb ->
   "Turn my landing page process into a checklist for founders, twenty-five dollars."
2. Paste 1-5 links to your past work -> Build my product
3. Read back to me -> say "confirm" -> it's listed
```

To buy as a person, open the product from `/market` and pay with a Pollar wallet that holds devnet USDC (faucet.circle.com, Solana devnet).

To buy as an AI agent, run the demo buyer with its own devnet keypair:

```bash
AGENT_KEYPAIR=~/.config/solana/agent.json npm run agent:pay -- https://talktuapay.vercel.app/api/p/<slug>/buy
```

## Configuration

All keys live in `.env.local` (see `.env.example`). It always wins over variables already set in your shell.

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY`, `POLLAR_SECRET_KEY` | Sign-in, wallets, USDC payments |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Database and live sales. Publishable key in the anon slot, secret key in the service role slot |
| `FIRECRAWL_API_KEY` | Reading your past work |
| `SERV_API_KEY`, `AGENT_MODEL` | The agent (default `claude-sonnet-5.5`) |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Voice. The key needs Speech to Text and Text to Speech permissions |
| `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_USDC_MINT` | Solana devnet and the USDC mint |
| `X402_FACILITATOR_URL` | Optional. Defaults to `https://www.x402.org/facilitator` |

Never paste keys into chat, issues or commits. `.env.local` is git-ignored.

## API

```text
POST /api/parse-product          spoken brief -> draft product
POST /api/products/<id>/sources  read one past-work link
POST /api/products/<id>/build    write the product from what was read
POST /api/readback               read the saved product aloud
POST /api/products/<id>/list     list or unlist
GET  /api/catalog                every listed product, with x402 buy URLs
GET  /api/p/<slug>               public preview (no section bodies)
POST /api/p/<slug>/confirm       verify a person's purchase on Solana
GET  /api/p/<slug>/buy           x402 purchase for agents
GET  /api/p/<slug>/content       re-open a purchase with its receipt
```

## Important limits

- Devnet only. Payments use test USDC.
- The app holds no keypair. People pay from their own wallet through Pollar; for agents, the x402 facilitator pays the network fee.
- Pages behind a login cannot be read. Link public pages.
- The agent never fills gaps with generic advice. Sections without a real source are dropped.
- The x402 path has not yet been run end to end against the live facilitator.

## Development

```bash
npx tsc --noEmit     # typecheck
npm run lint         # lint
npm test             # unit tests: money, read-back, citations, on-chain checks
npm run build        # production build
```

Pushing to `main` deploys to Vercel.
