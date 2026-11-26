import { useId } from "react";
import { APP_NAME } from "@/lib/config";

/** The Pennyread mark: a penny with a page inside it. A penny for a read. */
export function LogoMark({ size = 24, className = "" }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label={APP_NAME}>
      <defs>
        <linearGradient id={id} x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffd9a0" />
          <stop offset=".55" stopColor="#f6a19a" />
          <stop offset="1" stopColor="#c9b7f2" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="#1d1730" />
      <circle cx="32" cy="32" r="22.5" fill={`url(#${id})`} />
      <circle cx="32" cy="32" r="19.5" fill="none" stroke="#1d1730" strokeOpacity=".14" strokeWidth="1.2" />
      <path d="M23 19h12.5l6 6v19a2 2 0 0 1-2 2h-16.5a2 2 0 0 1-2-2v-23a2 2 0 0 1 2-2z" fill="#1d1730" />
      <path d="M35.5 19v4a2 2 0 0 0 2 2h4" fill="none" stroke="#f6a19a" strokeWidth="2" strokeLinejoin="round" />
      <g stroke="#fbe3cf" strokeWidth="3" strokeLinecap="round">
        <path d="M26.5 31.5h10.5" />
        <path d="M26.5 38.5h6.5" />
      </g>
    </svg>
  );
}

/** Mark + wordmark, used in every header. */
export function Logo({ size = 26, className = "", textClass = "text-[19px]" }: { size?: number; className?: string; textClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className={`font-semibold tracking-[-0.035em] text-ink ${textClass}`}>{APP_NAME}</span>
    </span>
  );
}
