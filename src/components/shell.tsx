"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { usePollar, WalletButton } from "@pollar/react";
import { APP_NAME } from "@/lib/config";

const NAV = [
  { href: "/products", label: "Products", match: (p: string) => p === "/products" || (p.startsWith("/products/") && p !== "/products/new"), icon: "grid" },
  { href: "/products/new", label: "New product", match: (p: string) => p === "/products/new", icon: "plus" },
  { href: "/market", label: "Market", match: (p: string) => p === "/market", icon: "store" },
] as const;

function Icon({ name }: { name: (typeof NAV)[number]["icon"] | "bot" }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "grid")
    return (
      <svg {...common}>
        <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
      </svg>
    );
  if (name === "plus")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 8v8M8 12h8" />
      </svg>
    );
  if (name === "store")
    return (
      <svg {...common}>
        <path d="M4 9.5 5.5 4h13L20 9.5" />
        <path d="M4 9.5c0 1.4 1.1 2.5 2.7 2.5S9.3 10.9 9.3 9.5c0 1.4 1.2 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1.1 2.5 2.6 2.5S20 10.9 20 9.5" />
        <path d="M5.5 12v8h13v-8" />
      </svg>
    );
  return (
    <svg {...common}>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 4v4M9 13h.01M15 13h.01M9 17h6" />
    </svg>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { isAuthenticated } = usePollar();
  // The landing and sign-in pages carry their own nav; a buyer's product page stays clean.
  const bare = (path === "/" && !isAuthenticated) || path === "/signin";
  const withSidebar = isAuthenticated && !bare && !path.startsWith("/p/");

  if (bare) return <main className="flex w-full flex-1 flex-col">{children}</main>;

  if (withSidebar)
    return (
      <div className="flex w-full flex-1">
        {/* sidebar (desktop) */}
        <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-line bg-surface/70 px-4 py-5 backdrop-blur md:flex">
          <Link href="/products" className="px-2 text-[19px] font-semibold tracking-[-0.03em]">
            {APP_NAME}
          </Link>
          <nav className="mt-8 flex flex-col gap-1">
            {NAV.map((s) => {
              const on = s.match(path);
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-[11px] px-3 text-[14px] font-medium transition-colors ${on ? "bg-ink text-surface" : "text-ink/70 hover:bg-sunk hover:text-ink"}`}
                >
                  <Icon name={s.icon} />
                  {s.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 px-3 text-[11px] font-medium uppercase tracking-wider text-muted">For agents</div>
          <a href="/api/catalog" target="_blank" rel="noreferrer" className="mt-1 flex min-h-11 items-center gap-3 rounded-[11px] px-3 text-[14px] font-medium text-ink/70 hover:bg-sunk hover:text-ink">
            <Icon name="bot" />
            Catalog (x402)
          </a>
          <div className="mt-auto border-t border-line pt-4">
            <WalletButton />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* top bar (phones) */}
          <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur md:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Link href="/products" className="text-[18px] font-semibold tracking-[-0.03em]">
                {APP_NAME}
              </Link>
              <div className="min-w-0 shrink-0">
                <WalletButton />
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
              {NAV.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium ${s.match(path) ? "bg-ink text-surface" : "text-ink/70"}`}
                >
                  <Icon name={s.icon} />
                  {s.label}
                </Link>
              ))}
            </nav>
          </header>
          <main className="flex-1 pt-6">{children}</main>
        </div>
      </div>
    );

  // Signed out on an app page or the market: a simple top bar with sign-in.
  return (
    <div className="flex w-full flex-1 flex-col">
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 md:px-8">
        <Link href="/" className="text-[19px] font-semibold tracking-[-0.03em]">
          {APP_NAME}
        </Link>
        <div className="flex items-center gap-2">
          {path !== "/market" ? (
            <Link href="/market" className="hidden min-h-11 items-center rounded-full px-4 text-sm text-muted hover:text-ink sm:inline-flex">
              Market
            </Link>
          ) : null}
          <Link href={`/signin?next=${encodeURIComponent(path)}`} className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85">
            Sign in
          </Link>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}

export function Container({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto w-full ${narrow ? "max-w-2xl" : "max-w-5xl"} px-4 pb-24 pt-2 md:px-8`}>{children}</div>;
}

export function Panel({ title, children, right }: { title?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="surface p-5 md:p-6">
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-[13px] font-medium text-muted">{title}</h2>
          {right}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Button({
  children,
  onClick,
  disabled,
  kind = "primary",
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  kind?: "primary" | "ghost" | "danger";
  type?: "button" | "submit";
  className?: string;
}) {
  const base =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40";
  const look =
    kind === "primary"
      ? "bg-ink text-surface hover:bg-ink/85"
      : kind === "danger"
        ? "border border-alert/40 bg-surface text-alert hover:bg-alert/5"
        : "border border-line bg-surface text-ink hover:bg-sunk";
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${look} ${className}`}>
      {children}
    </button>
  );
}

export function ErrorLine({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-alert">
      {children}
    </p>
  );
}

export function SignedOut({ what }: { onSignIn?: () => void; what: string }) {
  const path = usePathname();
  return (
    <Container narrow>
      <div className="surface mx-auto mt-16 max-w-md p-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in to {what}</h1>
        <p className="mt-2 text-sm text-muted">Email, Google, or a Solana wallet, through Pollar.</p>
        <div className="mt-6">
          <Link href={`/signin?next=${encodeURIComponent(path)}`} className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85">
            Sign in
          </Link>
        </div>
      </div>
    </Container>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone =
    status === "paid"
      ? "bg-[#edff00] text-black"
      : status === "overdue"
        ? "bg-alert/10 text-alert"
        : status === "sent" || status === "listed"
          ? "bg-ink/8 text-ink"
          : "bg-sunk text-muted";
  return <span className={`num inline-flex rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${tone}`}>{status}</span>;
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  source,
  missing,
  origin,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  type?: string;
  source?: string | null;
  missing?: boolean;
  origin?: string;
}) {
  return (
    <label className="block">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-xs text-muted">{label}</span>
        <SourceTag source={source} missing={missing} origin={origin} />
      </span>
      <input
        type={type}
        value={value}
        readOnly={!onChange}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className={`mt-1 min-h-11 w-full rounded-xl border bg-paper/40 px-3 text-[15px] outline-none focus:border-ink ${missing ? "border-alert/40" : "border-line"}`}
      />
    </label>
  );
}

export function SourceTag({ source, missing, origin }: { source?: string | null; missing?: boolean; origin?: string }) {
  if (missing) return <span className="num text-[11px] text-alert">missing</span>;
  if (source)
    return (
      <a href={source} target="_blank" rel="noreferrer" className="num max-w-[60%] truncate text-[11px] text-muted underline decoration-line underline-offset-2 hover:text-ink">
        {origin === "edited" ? "edited · was from " : "from "}
        {hostOf(source)}
      </a>
    );
  if (origin) return <span className="num text-[11px] text-muted">{origin === "spoken" ? "you said" : origin}</span>;
  return null;
}

export const hostOf = (u: string) => {
  try {
    const x = new URL(u);
    return x.hostname.replace(/^www\./, "") + (x.pathname.length > 1 ? x.pathname : "");
  } catch {
    return u;
  }
};
