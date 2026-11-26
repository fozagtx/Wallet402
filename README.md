# TalkTuapay

**Request money at the speed of thought.** Speak an invoice, paste two links, confirm by voice, get paid in USDC on Solana.
And turn a skill into a digital product by talking about it, which people and AI agents can buy.

Built for the Dev3pack Solana Hackathon (Nov 27 to 29, 2026). Solana devnet, test USDC only.

## The flow

1. **Speak.** ElevenLabs speech-to-text writes down "Invoice Acme for the landing page, eight hundred dollars, due in seven days."
2. **Paste two links.** These are the client's site or job post, and the delivered work. Firecrawl reads the client's legal name, email, address, agreed rate and proof of delivery. Every field shows the page it came from.
3. **Check.** If the spoken total and the job post's total differ, confirmation is blocked until you pick one. Missing fields stay blank and are marked missing, never guessed.
4. **Hear it back.** ElevenLabs text-to-speech reads the client, total, currency, due date and delivered work. You say "confirm" or tap Edit.
5. **Payment link.** The invoice becomes `sent` with a long, unguessable link.
6. **Paid.** There are two ways to pay:
   - A person opens the link, sees the proof of delivery, and pays with a Pollar wallet.
   - An AI agent requests the same invoice's x402 URL, gets an HTTP 402, and pays over x402.

   Either way the server reads the transaction on devnet and marks the invoice paid only when the exact amount reached the payout wallet. Supabase Realtime flips the list to paid without a refresh.

**Skill → product.**
1. Say which skill to package and paste links to past work.
2. Firecrawl reads them.
3. The agent writes a guide, checklist or template only from those pages, and each section cites its source. Sections that cite nothing real are dropped.
4. You hear it back, set the price, and list it.
5. People buy it on `/p/<slug>`. Agents find it at `/api/catalog` and buy at `/api/p/<slug>/buy` over x402.

## Sponsor tools and their jobs

| Tool | Job |
|---|---|
| **Solana** | USDC settles on devnet. The server reads token balance changes to confirm every payment. |
| **Pollar** | Sign-in for freelancers and payers, the freelancer's payout wallet, and `sendPayment` of devnet USDC from the payer's wallet. |
| **Firecrawl** | Reads client, job-post, delivery and past-work pages into fixed JSON schemas (`src/lib/schemas.ts`), and keeps the raw page text for audit. |
| **ElevenLabs** | Speech-to-text for invoices and product briefs; multilingual text-to-speech for read-back. |
| **Supabase** | Postgres for invoices, clients, line items, extractions, payments and products. Realtime broadcast for the live paid update. |
| **Solana Mobile** | A mobile web build. The full flow works at 390px with 44px touch targets. |
| **x402** | AI agents pay invoices and buy products with HTTP 402 + USDC. The x402.org facilitator pays the fee, so the app holds no keypair. |

The AI steps (reading the transcript, the paste fallback, building products) run on OpenServ SERV through the Anthropic SDK.

## Run it

```bash
cp .env.example .env.local     # fill in the keys
# Supabase: run supabase/migrations/0001_init.sql in the SQL editor
npm install
npm run dev
npm test                       # unit tests: money, merge, read-back, on-chain checks
```

Pollar dashboard (Test mode = devnet):
- Enable Solana.
- Add the devnet USDC mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` under Wallets > Tokens.
- Turn on sponsored fees and a starting SOL balance.

Payers get devnet USDC at faucet.circle.com.

**Agent payer demo:**

```bash
AGENT_KEYPAIR=~/.config/solana/agent.json npm run agent:pay -- https://<host>/api/pay/<token>/x402
```

## Security model

- Every table has RLS on with no policies, so the browser's anon key reads nothing.
- The Next.js server verifies the Pollar token on each request and scopes every query to that user. Another user's invoice id returns 404.
- The public payment page reads one invoice through `public_invoice(pay_token)`. It returns only amount, line items, proof link, freelancer name and payout wallet.
- `paid` is set only by `mark_invoice_paid`, and only from `sent`. It requires the on-chain amount to equal the total, and the transaction to be newer than the payment link. Each signature can be used once, across all invoices and products.
- Spoken audio isn't stored; only the transcript is.
