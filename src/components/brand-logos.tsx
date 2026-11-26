import { useId } from "react";

/** Solana mark: three slanted bars, purple to green. */
export function SolanaLogo({ size = 16, className = "" }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size * 0.78} viewBox="0 0 397.7 311.7" className={className} role="img" aria-label="Solana">
      <defs>
        <linearGradient id={id} x1="360.9" y1="351.5" x2="141.2" y2="-69.3" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#00FFA3" />
          <stop offset="1" stopColor="#DC1FFF" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7zM64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8zM333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z"
      />
    </svg>
  );
}

/** USDC mark: blue coin with the dollar sign and side arcs. */
export function UsdcLogo({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} role="img" aria-label="USDC">
      <circle cx="16" cy="16" r="16" fill="#2775CA" />
      <path
        fill="#fff"
        d="M20.2 18.1c0-2.2-1.3-2.9-3.9-3.2-1.9-.3-2.2-.8-2.2-1.6s.6-1.4 1.8-1.4c1.1 0 1.7.4 2 1.3.1.2.2.3.4.3h1c.3 0 .4-.2.4-.4v-.1c-.3-1.3-1.3-2.3-2.7-2.4V9.2c0-.2-.2-.4-.5-.4h-.9c-.2 0-.4.2-.5.4v1.4c-1.8.3-3 1.5-3 3 0 2.1 1.3 2.9 3.9 3.2 1.7.3 2.3.7 2.3 1.7s-.9 1.6-2 1.6c-1.6 0-2.1-.7-2.3-1.6-.1-.2-.2-.3-.4-.3h-1c-.3 0-.4.2-.4.4v.1c.3 1.5 1.2 2.5 3.1 2.8v1.4c0 .2.2.4.5.4h.9c.2 0 .4-.2.5-.4v-1.4c1.8-.3 3.1-1.6 3.1-3.3z"
      />
      <path
        fill="#fff"
        d="M13 24.3c-4.6-1.7-7-6.8-5.3-11.3.9-2.5 2.8-4.4 5.3-5.3.2-.1.4-.3.4-.6v-.9c0-.2-.1-.4-.4-.4h-.1c-5.5 1.7-8.5 7.6-6.8 13.1 1 3.3 3.6 5.8 6.8 6.8.2.1.5 0 .5-.3v-.9c.1-.1-.1-.3-.4-.5zm6.3-18.4c-.2-.1-.5 0-.5.3v.9c0 .3.2.5.4.6 4.6 1.7 7 6.8 5.3 11.3-.9 2.5-2.8 4.4-5.3 5.3-.2.1-.4.3-.4.6v.9c0 .2.1.4.4.4h.1c5.5-1.7 8.5-7.6 6.8-13.1-1-3.3-3.6-5.9-6.8-6.9z"
      />
    </svg>
  );
}

/** "USDC on Solana" with both marks, inline in text. */
export function UsdcOnSolana({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap align-middle ${className}`}>
      <UsdcLogo size={size} />
      <span>USDC</span>
      <span className="text-muted">on</span>
      <SolanaLogo size={size} />
      <span>Solana</span>
    </span>
  );
}
