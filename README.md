# TalkTuapay

Request money at the speed of thought: say an invoice, paste two links, confirm by voice, and get paid in USDC on Solana by people or AI agents.

Live: https://talktuapay.vercel.app (Solana devnet, test USDC only)

## What is it?

TalkTuapay turns a spoken sentence into a payable invoice, and a spoken skill into a product you can sell. It is built from five parts:

- **Voice** hears you and reads the result back. ElevenLabs speech-to-text and text-to-speech. Optional; without it, the browser's own speech is used.
- **Reader** pulls facts from the pages you link: client name, email, address, agreed rate, proof of delivery, past work. Firecrawl with a fixed JSON schema per job. Required.
- **Agent** turns your words into fields, merges them with what the Reader found, and writes products from your past work. OpenServ SERV running Claude. Required.
- **Payments** signs you in, holds your payout wallet, and moves USDC on Solana. Pollar for people, x402 for AI agents. Required.
- **Store** keeps invoices, sources, payments and products, and pushes "paid" to your screen live. Supabase. Required.

You stay in charge. Nothing is sent until you hear the invoice read back and confirm it.

## How it works

```text
                    YOU SPEAK
       "Invoice Acme, landing page, $800, due in 7 days"
                        |
                        v
                 AGENT: draft fields
                        |
       +----------------+----------------+
       |                |                |
       v                v                v
   READER:          READER:          READER:
   client page      scope & rate     delivered work
       |                |                |
       +----------------+----------------+
                        |
                        v
            MERGE (sources kept per field)
                        |
              spoken total == page total?
                 |                 |
                 no                yes
                 |                 |
                 v                 |
         YOU PICK ONE              |
                 |                 |
                 +--------+--------+
                          |
                          v
            VOICE READS IT BACK -> you say "confirm"
                          |
                          v
                PAYMENT LINK  /pay/<token>
                 |                      |
                 v                      v
        person pays (Pollar)    AI agent pays (x402)
                 |                      |
                 +----------+-----------+
                            |
                            v
        server reads the transfer on Solana, checks amount + wallet
                            |
                            v
                 PAID (your list updates live)
```

Only the payment check can mark an invoice paid. It reads the transaction on devnet and requires the exact amount to reach your payout wallet after the link was created. A wrong amount leaves the invoice unpaid and is recorded. Reusing a transaction is ignored.

Selling a skill follows the same shape. You say what to make, link your past work, the Agent writes the product only from those pages (each section cites its source), you hear it back, and you list it. People buy it on `/p/<slug>`. Agents find it at `/api/catalog` and buy it at `/api/p/<slug>/buy`.

## Why use it?

- Bill right after delivery, from a phone, in one sentence.
- Every detail on the invoice links to the page it came from.
- A spoken total that disagrees with the job post is caught before anything is sent.
- One link works for people and for AI agents.
- Your list flips to paid the moment the USDC lands.

The two-minute target from voice to payable invoice depends on the pages you link and the network. It is a target, not a guarantee.

## Install

Requires Node.js 22 or newer.

```bash
git clone https://github.com/fozagtx/Talktuapay.git
cd Talktuapay
npm install
cp .env.example .env.local   # then fill in the keys
```

Create the database: open your Supabase project's SQL Editor, paste `supabase/migrations/0001_init.sql`, and run it.

In the Pollar dashboard (Test mode is Solana devnet):

- Add your site under Developers > Websites > Allowed origins, for example `http://localhost:3000` and your deployed URL.
- Enable Solana and add the devnet USDC mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` under Wallets > Tokens.

## Quick start

Run the app:

```bash
npm run dev
```

Open http://localhost:3000, sign in, then:

```text
1. New invoice -> tap the orb -> "Invoice Acme for the landing page, eight hundred dollars, due in seven days."
2. Paste the client's page and the delivered work link -> Fetch details
3. Review -> Read back to me -> say "confirm"
4. Copy the payment link and send it
```

To pay as a person, open the link and pay with a Pollar wallet that holds devnet USDC (faucet.circle.com, Solana devnet).

To pay as an AI agent, run the demo payer with its own devnet keypair:

```bash
AGENT_KEYPAIR=~/.config/solana/agent.json npm run agent:pay -- https://talktuapay.vercel.app/api/pay/<token>/x402
```

To sell a skill: Products -> New product -> say what to make -> paste links to your past work -> Build -> Read back -> List.

## Configuration

All keys live in `.env.local` (see `.env.example`). It always wins over variables already set in your shell.

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY`, `POLLAR_SECRET_KEY` | Sign-in, wallets, USDC payments |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Database and live updates. Use the publishable key for the anon slot and the secret key for the service role slot |
| `FIRECRAWL_API_KEY` | Reading linked pages |
| `SERV_API_KEY`, `AGENT_MODEL` | The agent (default `claude-sonnet-5.5`) |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Voice. The key needs Speech to Text and Text to Speech permissions |
| `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_USDC_MINT` | Solana devnet and the USDC mint |
| `X402_FACILITATOR_URL` | Optional. Defaults to `https://www.x402.org/facilitator` |

Never paste keys into chat, issues or commits. `.env.local` is git-ignored.

## API

```text
POST /api/parse              transcript -> draft invoice
POST /api/extract            run one Reader job (client, scope_rate, proof)
POST /api/extract/paste      same fields from pasted text, for login-only pages
POST /api/readback           read the saved invoice or product aloud
POST /api/payment-link       confirm: draft -> sent, returns /pay/<token>
POST /api/payment-confirm    verify a person's payment on Solana
GET  /api/pay/<token>/x402   402 for agents, then settle and verify
GET  /api/catalog            listed products, with x402 buy URLs
GET  /api/p/<slug>/buy       x402 purchase of a product
```

## Important limits

- Devnet only. Payments use test USDC.
- The app holds no keypair. People sign with their own wallet through Pollar; for agents, the x402 facilitator pays the network fee.
- Pages behind a login cannot be read. Paste their text instead.
- A missing email, rate or address stays blank. It is never guessed.
- Payment links are copied and sent by you. The app does not send email.
- The x402 path has not yet been run end to end against the live facilitator.

## Development

```bash
npx tsc --noEmit     # typecheck
npm run lint         # lint
npm test             # unit tests: money, merge, read-back, on-chain checks
npm run test:live    # live run against Supabase, Firecrawl, SERV and Solana devnet
npm run build        # production build
```

Pushing to `main` deploys to Vercel.
