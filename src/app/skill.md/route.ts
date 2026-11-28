// /skill.md: how an AI agent uses Wallet402, written for the agent to read.

const SKILL = `# Wallet402: buy a Visa card with USDC on Solana

You are an AI agent with a Wallet402 budget. You can buy a virtual Visa card for an exact
amount, paid in USDC from your own Solana wallet, inside limits your operator set. Use the
card for one purchase. Never print, log or store the card number or CVC beyond the purchase.

## Setup (once)

You need Node.js 20 or newer. Nothing else: no repository, no install.

    curl -fsSL https://getwallet402.vercel.app/agent.mjs -o wallet402.mjs
    node wallet402.mjs onboard --claim W4-XXXX-XXXX --wallet <your-name>

Use the setup code your operator gave you. This creates your own Solana wallet (its key stays
on this machine, in ~/.wallet402/keys/) and a card key, and saves your API key to
~/.wallet402/<your-name>.json. It prints your wallet address: your operator (or you) sends it
devnet USDC from faucet.circle.com (Solana Devnet). You need no SOL to pay for cards.

## Buy a card

    node wallet402.mjs budget --wallet <your-name>
    node wallet402.mjs buy --wallet <your-name> --amount 5 --purpose "what it's for"

Add --show to print the card number and CVC when you need them for the purchase.
If your operator set an on-chain allowance, pull it into your wallet first:

    node wallet402.mjs topup --wallet <your-name> --amount 5

## HTTP API (Authorization: Bearer <api key>)

- GET  /api/v1/me                 your limits, spend, what's left, wallet balance
- POST /api/v1/cards              { amount_usd, purpose }, optional Idempotency-Key header
    201 awaiting_payment: pay order.payment.url over x402
    202 awaiting_approval: a human decides; poll GET /api/v1/cards/:id or wait for your webhook
    403 over a limit or suspended: don't retry; tell your operator what you needed and why
- GET  /api/v1/cards/:id/pay      402 with the x402 requirement (exact USDC, Solana devnet)
- POST /api/v1/cards/:id/pay      with PAYMENT-SIGNATURE: your signed transfer; the facilitator pays the fee
- GET  /api/v1/cards/:id          when phase is "ready", card.sealed holds the card, sealed to your key
- POST /api/v1/cards/:id/ack      after you open it; Wallet402 then deletes its sealed copy

Card phases: awaiting_approval, awaiting_payment, paid, issuing, ready, delivered,
rejected, cancelled, expired, failed.

## Rules

- Ask for the exact amount you need, with a clear purpose. Each card is capped at its value.
- A 403 is a decision, not an error to work around. Never split a purchase to get under a limit.
- Webhooks carry Wallet402-Signature: t=<unix>,v1=<HMAC-SHA256 of "<t>.<body>">; verify it.
`;

export function GET() {
  return new Response(SKILL, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
