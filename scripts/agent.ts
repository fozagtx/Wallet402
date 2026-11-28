// Wallet402 agent CLI. Each command acts as one agent, named by its OWS wallet.
//
//   npm run agent -- onboard --claim W4-7KQ4-M2XD --wallet travel-booker [--webhook https://…]
//   npm run agent -- budget  --wallet travel-booker
//   npm run agent -- buy     --wallet travel-booker --amount 5 --purpose "Domain renewal" [--show]
//   npm run agent -- cards   --wallet travel-booker
//   npm run agent -- topup   --wallet travel-booker --amount 5   (pull USDC from the operator's Squads vault, within the on-chain limit)
//
// WALLET402_URL picks the server (default https://getwallet402.vercel.app), OWS_VAULT_PATH the
// OWS vault (default ~/.ows), WALLET402_CONFIG the config file (default ~/.wallet402/<wallet>.json).
import { Wallet402, Wallet402Error, type Order } from "../sdk/wallet402.ts";

const [cmd, ...rest] = process.argv.slice(2);
const flags: Record<string, string | true> = {};
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (!a.startsWith("--")) continue;
  const next = rest[i + 1];
  if (next && !next.startsWith("--")) {
    flags[a.slice(2)] = next;
    i++;
  } else flags[a.slice(2)] = true;
}
const str = (k: string) => (typeof flags[k] === "string" ? (flags[k] as string) : undefined);
const wallet = str("wallet") ?? "wallet402-agent";

const say = (s: string) => console.log(s);
const step = (o: Order) => {
  const extra = o.phase === "awaiting_payment" && o.payment ? ` → paying ${o.payment.amount_usdc} USDC to ${o.payment.pay_to.slice(0, 4)}…` : o.tx_ref ? `  ${o.explorer}` : "";
  say(`  · ${o.status}${extra}`);
};

async function main() {
  switch (cmd) {
    case "onboard": {
      const claim = str("claim");
      if (!claim) throw new Error("Pass the claim code from the dashboard: --claim W4-XXXX-XXXX");
      const agent = await Wallet402.onboard({ claimCode: claim, wallet, webhookUrl: str("webhook") });
      say(`✓ ${agent.config.name} is paired.`);
      say(`  OWS wallet "${agent.config.wallet}"  ${agent.address}`);
      say(`  Fund it with devnet USDC (faucet.circle.com, Solana devnet). No SOL needed: the x402 facilitator pays fees.`);
      say(`  Config (API key + card key): keep it private and on persistent storage.`);
      return;
    }
    case "budget": {
      const b = await Wallet402.load({ wallet }).budget();
      say(`${b.agent.name} (${b.agent.status})  wallet ${b.agent.wallet_address}`);
      say(`  balance     ${b.wallet ? `${b.wallet.usdc} USDC, ${b.wallet.sol} SOL` : "unavailable"}`);
      say(`  per card    $${b.limits.per_order_usd}${b.limits.approval_over_usd !== null ? `  (asks a human over $${b.limits.approval_over_usd})` : ""}`);
      say(`  ${(b.limits.period_days ?? 1) === 1 ? "Today" : `Last ${b.limits.period_days} days`}: $${b.spent.last_24h_usd} of $${b.limits.daily_usd}`);
      say(`  lifetime    $${b.spent.lifetime_usd} of $${b.limits.lifetime_usd}`);
      say(`  next card   up to $${b.remaining.next_card_max_usd}`);
      return;
    }
    case "topup": {
      const amount = str("amount");
      if (!amount) throw new Error("Pass the amount: --amount 5");
      const agent = Wallet402.load({ wallet });
      say(`Pulling $${amount} from the operator's Squads wallet into ${agent.config.name}…`);
      const r = await agent.topup(amount);
      say(`✓ Done. ${r.explorer}`);
      return;
    }
    case "buy": {
      const amount = str("amount");
      if (!amount) throw new Error("Pass the card value: --amount 5");
      const agent = Wallet402.load({ wallet });
      say(`Ordering a $${amount} card for ${agent.config.name}…`);
      const started = Date.now();
      const card = await agent.buyCard({ amount, purpose: str("purpose"), onUpdate: step });
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      say(`✓ Visa •••• ${card.last4}, expires ${card.exp_month}/${card.exp_year}, in ${secs} s`);
      if (flags.show) say(`  number ${card.number}  cvc ${card.cvc}`);
      else say("  Add --show to print the number and CVC.");
      return;
    }
    case "cards": {
      const orders = await Wallet402.load({ wallet }).orders();
      if (!orders.length) say("No orders yet.");
      for (const o of orders) say(`${o.id.slice(0, 8)}  $${o.amount_usd.padStart(7)}  ${o.status.padEnd(22)} ${o.card ? `•••• ${o.card.last4}` : ""}  ${o.purpose}`);
      return;
    }
    default:
      say("Usage: node agent.mjs <onboard|budget|buy|cards|topup> --wallet <name> [--claim W4-XXXX-XXXX] [--amount 5] [--purpose \"…\"]");
      say("Instructions: https://getwallet402.vercel.app/skill.md");
      process.exitCode = cmd ? 1 : 0;
  }
}

main().catch((e) => {
  const err = e as Wallet402Error;
  console.error(`✗ ${err.message}${err.code ? `  [${err.code}${err.status ? ` ${err.status}` : ""}]` : ""}`);
  process.exit(1);
});
