# Rebuild progress (TalkTuapay: voice invoices + skill products, x402 for agents)

Plan: ~/.claude/plans/rebuild-pasted-content-id-4f78-lexical-dahl-of-fb146a49-9416-4169-89b4-82ebcd0d270b.md

## Done (2026-11-26)
- Removed the perps code (Velocity, policy program, trade/rules pages, landing). Deps swapped: +@supabase/supabase-js, +@solana/spl-token.
- src/lib/config.ts: USDC devnet mint, x402 network ids, facilitator (x402.org, which pays the fee, so the app holds no keypair).
- .env.example: Supabase + Firecrawl keys added. **.env.local still has no Supabase or Firecrawl keys.**
- supabase/migrations/0001_init.sql: all tables, RLS on with no policies, public_invoice(), mark_invoice_paid(). Not applied yet.
- src/lib/db/server.ts: service-role client, ensureProfile, realtime broadcast (REST), randomToken.
- src/lib/money.ts (+test), src/lib/merge.ts (+test): 8 tests pass.
- src/lib/schemas.ts: Firecrawl job schemas, transcript/product schemas. src/lib/firecrawl.ts: v2 scrape with JSON schema.
- src/lib/agent/tasks.ts: parse transcript, parse product brief, paste fallback, build product (SERV).
- src/lib/solana/transfer.ts (receivedBy, checkTransferTx), src/lib/solana/server.ts (readTransfer).
- src/lib/payments.ts: confirmInvoicePayment / confirmProductPurchase, the only paths to paid.
- src/lib/x402.ts: 402 requirements (v2), payload pre-check, facilitator verify + settle.

## Done (2026-11-26, second session)
- All API routes (invoices, extract + paste, readback, payment link, pay, confirm, x402, products, catalog).
- All pages: landing hero (thought animation + voice orb), /invoices, /invoices/new, /invoices/[id], /pay/[token],
  /products, /products/new, /products/[id], /p/[slug]. Realtime list updates via Supabase broadcast.
- scripts/x402-pay.ts demo agent (`npm run agent:pay -- <url>`).
- 20 unit tests pass (`npm test`), tsc clean, lint clean (1 old warning in gradient-surface), `next build` passes.
- Landing page checked at 390px with Puppeteer mobile emulation: no horizontal scroll.

## Still to do
1. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, FIRECRAWL_API_KEY to .env.local.
2. Run supabase/migrations/0001_init.sql in the Supabase SQL editor, and confirm anon can't select from any table.
3. Live end-to-end on devnet: voice → links → review → read back → link → pay from a second Pollar account → list flips to paid.
4. Live x402 run with the demo agent against the x402.org facilitator. This is untested against the live facilitator: its
   /verify and /settle behavior, and whether a fresh payout ATA must exist first.
5. Negative controls (PRD section 12) on the live stack.

## Live checks (2026-11-26)
- Schema applied in Supabase. The anon key sees empty tables, can't insert, and can't call public_invoice.
- `npm run test:live` passes 7/7 against real SERV, Firecrawl, Supabase and Solana devnet. A real 20 USDC devnet transfer
  marked an invoice paid once; the second confirm was ignored; a wrong amount stayed sent; an older tx was refused;
  another user got 404; a dead link failed by name.
- ElevenLabs: speech-to-text works. The key lacks text_to_speech, so read-back falls back to browser speech until it's added.
- A stale SERV_API_KEY in the user's shell overrode .env.local; next.config.ts now makes .env.local win.
- Not yet done: a browser run signed in with Pollar (voice → paid), and a live x402 payment with scripts/x402-pay.ts.
