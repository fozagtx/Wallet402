/** Where to buy USDC for a wallet: MoonPay (card or bank, real money on mainnet). */
export function MoonPayLink() {
  return (
    <a
      href="https://www.moonpay.com/buy/usdc"
      target="_blank"
      rel="noreferrer"
      className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-ink/80 underline underline-offset-2 hover:text-ink"
    >
      Buy USDC with MoonPay
      <svg aria-hidden width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 17L17 7M9 7h8v8" />
      </svg>
    </a>
  );
}
