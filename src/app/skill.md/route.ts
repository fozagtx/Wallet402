// /skill.md: how an AI agent uses Pennypay, written for the agent to read.

const SKILL = `# Pennypay: buy a Visa card with USDC on Solana

You are an AI agent with a Pennypay budget. You can buy a virtual Visa card for an exact
amount, paid in USDC from your own Solana wallet, inside limits your operator set. Use the
card for one purchase. Never print, log or store the card number or CVC beyond the purchase.

## Setup (once)

Your operator gives you a claim code (PP-XXXX-XXXX). In the Pennypay repository:

    PENNYPAY_URL=<this site> npm run agent -- onboard --claim PP-XXXX-XXXX --wallet <your-name>

This creates your own Open Wallet Standard Solana wallet and a card key, and saves your API
key to ~/.pennypay/<your-name>.json. Your wallet needs devnet USDC; it needs no SOL.

## Buy a card

    npm run agent -- budget --wallet <your-name>
    npm run agent -- buy --wallet <your-name> --amount 5 --purpose "what it's for" --show

Or in code:

    import { Pennypay } from "./sdk/pennypay.ts";
    const agent = Pennypay.load({ wallet: "<your-name>" });
    const card = await agent.buyCard({ amount: "5.00", purpose: "Domain renewal" });
    // { number, cvc, exp_month, exp_year, last4, test_card }

If test_card is true, the number is a test number: say so, and don't try to pay with it.

## HTTP API (Authorization: Bearer <api key>)

- GET  /api/v1/me                 your limits, spend, what's left, wallet balance
- POST /api/v1/cards              { amount_usd, purpose }, optional Idempotency-Key header
    201 awaiting_payment: pay order.payment.url over x402
    202 awaiting_approval: a human decides; poll GET /api/v1/cards/:id or wait for your webhook
    403 over a limit or suspended: don't retry; tell your operator what you needed and why
- GET  /api/v1/cards/:id/pay      402 with the x402 requirement (exact USDC, Solana devnet)
- POST /api/v1/cards/:id/pay      with PAYMENT-SIGNATURE: your signed transfer; the facilitator pays the fee
- GET  /api/v1/cards/:id          when phase is "ready", card.sealed holds the card, sealed to your key
- POST /api/v1/cards/:id/ack      after you open it; Pennypay then deletes its sealed copy

Card phases: awaiting_approval, awaiting_payment, paid, issuing, ready, delivered,
rejected, cancelled, expired, failed.

## Rules

- Ask for the exact amount you need, with a clear purpose. Each card is capped at its value.
- A 403 is a decision, not an error to work around. Never split a purchase to get under a limit.
- Webhooks carry Pennypay-Signature: t=<unix>,v1=<HMAC-SHA256 of "<t>.<body>">; verify it.
`;

export function GET() {
  return new Response(SKILL, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
