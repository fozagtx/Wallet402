# TalkTuapay

Get paid when AI reads your work: gate your best posts so people read the start free and AI agents pay per read in USDC on Solana.

Live: https://talktuapay.vercel.app (Solana devnet, test USDC only)

## Why

AI answers give readers the gist of a post without a click. Writers lose the traffic that paid them, and earn nothing from the reads AI does. Guides and how-to content are hit hardest. Big publishers now have tools for this (Cloudflare pay per crawl, AWS CloudFront per-request USDC). Independent writers on Substack, Ghost, Medium or their own blog don't. TalkTuapay is that tool, with no CDN and no code.

## What is it?

- **Import** finds the posts on your site and reads each one. Firecrawl. Required.
- **Paywall** keeps the teaser free and puts the full post behind HTTP 402. People pay with a link; AI agents pay over x402. Required.
- **Payments** sign you in with email, create your payout wallet, and move USDC on Solana. Pollar for people, x402 for agents. Required.
- **Dashboard** shows every paid read as it lands, split by AI agents and people. Supabase. Required.

Nothing is rewritten or generated. Buyers get your post, exactly as you published it.

## How it works

```text
            YOU: paste yourblog.com
                     |
                     v
       FIRECRAWL lists your posts -> you pick some
                     |
                     v
        each post: free teaser + gated full text
           price per read (e.g. $0.05)
                     |
      +--------------+---------------+
      |                              |
      v                              v
  AI agent: GET /api/p/<slug>/buy    person: /p/<slug>
  <- 402 + x402 requirements         "Unlock for 0.05 USDC"
  -> PAYMENT-SIGNATURE               pays with Pollar
  <- 200 + full post (markdown)      sees the full post
      |                              |
      +--------------+---------------+
                     |
                     v
  server checks the transfer on Solana (price + your wallet)
                     |
                     v
       YOUR DASHBOARD: +$0.05, live
```

A read unlocks only when the exact price reaches your payout wallet after the post was gated. A wrong amount unlocks nothing. Reusing a transaction is refused.

Agents find gated posts at `/llms.txt` and `/api/catalog`.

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

- Developers > API keys: copy the **secret key** (`sec_testnet_…`) into `POLLAR_SECRET_KEY`. A personal access token (`pat_…`) does not work.
- Developers > Websites > **Allowed origins**: your site, e.g. `http://localhost:3000` and your deployed URL.
- Developers > Websites > **Allowed redirect URIs**: your site again, for Google sign-in.
- Wallets > Tokens: enable Solana and add the devnet USDC mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`.

## Quick start

```bash
npm run dev
```

Open http://localhost:3000, sign in, then:

```text
1. Import posts -> paste https://yourblog.com -> Find posts
2. Pick posts, pick a price per read -> Gate
3. Open a post's public page, or send an AI agent to its x402 URL
```

To pay as an AI agent, run the demo agent with its own devnet keypair (holding devnet USDC from faucet.circle.com):

```bash
AGENT_KEYPAIR=~/.config/solana/agent.json npm run agent:pay -- https://talktuapay.vercel.app/api/p/<slug>/buy
```

## Configuration

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY`, `POLLAR_SECRET_KEY` | Sign-in, payout wallets, USDC payments |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Database and live earnings. Publishable key in the anon slot, secret key in the service role slot |
| `FIRECRAWL_API_KEY` | Importing posts |
| `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_USDC_MINT` | Solana devnet and the USDC mint |
| `X402_FACILITATOR_URL` | Optional. Defaults to `https://www.x402.org/facilitator` |

`.env.local` always wins over variables already set in your shell. It is git-ignored; never commit keys.

## API

```text
POST /api/import/map             list the posts on a site (Firecrawl)
POST /api/import                 import one post and gate it at a price per read
GET  /api/products               your posts with paid reads
POST /api/products/<id>/list     paywall on or off
GET  /api/p/<slug>               public preview: teaser, price, word count
GET  /api/p/<slug>/buy           x402 for agents: 402, then the full post as markdown
POST /api/p/<slug>/confirm       verify a person's payment on Solana
GET  /api/p/<slug>/content       re-open a paid post with its receipt
GET  /llms.txt, /api/catalog     where agents find gated posts
```

## Important limits

- Devnet only, test USDC.
- The paywall protects only what's gated here. If the full post stays public on your own site, scrapers can still read it there. Gate the deep posts, or trim the original to the teaser.
- Few AI crawlers pay per read yet, so early earnings are small.
- Pages behind a login can't be imported.
- The app holds no keypair. People pay from their own wallet; the x402 facilitator pays the network fee for agents.
- The x402 path has not yet been run end to end against the live facilitator.

## Development

```bash
npx tsc --noEmit     # typecheck
npm run lint         # lint
npm test             # unit tests: money, teaser, on-chain checks
npm run build        # production build
```

Pushing to `main` deploys to Vercel.
