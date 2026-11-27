# Pennypay

Get paid by foreign clients in seconds, not days: say the invoice, send one link, and get paid in USDC on Solana instead of losing 5–10% to bank fees and FX.

Live: https://pennypay.vercel.app (Solana devnet, test USDC only)

## Why

Freelancers paid from abroad lose 5–10% of every invoice to FX spreads and fees, and wait 3–5 days for the money. A $200 transfer costs 6.49% on average, across a $905B-a-year flow. USDC on Solana settles in under a second for about a tenth of a cent.

## How it works

```text
  YOU: "Invoice Acme for the landing page, eight hundred dollars, due in seven days."
                              |
                              v
         AI turns it into an invoice (client, work, amount, due date)
                              |
                              v
   paste the client's job post + the work you delivered
   Firecrawl fills the client's name, email and agreed rate, with sources
                              |
              said total == job post total?  -- no -->  you pick one
                              |
                              v
         Pennypay reads the invoice back to you -> say "confirm"
                              |
                              v
               one payment link -> send it to your client
                              |
                              v
     client pays in USDC (Pollar) -> checked on Solana -> PAID, live
```

An invoice is marked paid only when the exact amount reaches your wallet after the link was created. A wrong amount leaves it unpaid; a reused transaction is ignored.

## Sponsor tools and their jobs

| Tool | Job |
|---|---|
| **ElevenLabs** | Writes down the spoken invoice and reads it back for confirmation |
| **Firecrawl** | Reads the client's job post and the delivered work to fill the invoice |
| **Pollar** | Email sign-in, your payout wallet, and the client's USDC payment |
| **Supabase** | Stores invoices and payments; flips the invoice to paid live |
| **Solana** | USDC settles in under a second for about $0.001 |

## Run it

Requires Node.js 22 or newer.

```bash
git clone https://github.com/fozagtx/Pennypay.git
cd Pennypay
npm install
cp .env.example .env.local   # fill in the keys
npm run dev
```

Create the database by running `supabase/migrations/0001_init.sql` in your Supabase SQL Editor.

In the Pollar dashboard (Test mode = devnet), under Developers > Websites, add your site to **Allowed origins** and **Allowed redirect URIs**, and use the `sec_testnet_…` secret key for `POLLAR_SECRET_KEY`.

## Development

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

Pushing to `main` deploys to Vercel.
