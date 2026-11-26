"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { usePollar, WalletButton } from "@pollar/react";
import { APP_NAME } from "@/lib/config";

const NAV = [
  { href: "/invoices", label: "Invoices" },
  { href: "/products", label: "Products" },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { isAuthenticated } = usePollar();
  const publicPage = path.startsWith("/pay/") || path.startsWith("/p/");
  // The landing page has its own single top nav.
  const landing = (path === "/" && !isAuthenticated) || path === "/signin";
  return (
    <div className="flex w-full flex-1 flex-col">
      {landing ? null : <header className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-4 md:flex-nowrap md:px-8">
        <Link href={isAuthenticated && !publicPage ? "/invoices" : "/"} className="flex items-baseline gap-2">
          <span className="text-[19px] font-semibold tracking-[-0.03em]">{APP_NAME}</span>
        </Link>
        {isAuthenticated && !publicPage ? (
          <nav className="order-last flex w-full items-center gap-1 text-sm md:order-none md:w-auto">
            {NAV.map((s) => (
              <Link
                key={s.href}
                href={s.href}
                className={`flex min-h-11 items-center rounded-full px-3.5 ${path.startsWith(s.href) ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
        ) : null}
        {/* Pollar's own button: sign-in when signed out; wallet, balance and sign-out when signed in. */}
        <div className="min-w-0 shrink-0">
          {isAuthenticated ? (
            <WalletButton />
          ) : (
            <Link href={`/signin?next=${encodeURIComponent(path)}`} className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85">
              Sign in
            </Link>
          )}
        </div>
      </header>}
      <main className="flex-1">{children}</main>
    </div>
  );
}

export function Container({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto w-full ${narrow ? "max-w-2xl" : "max-w-5xl"} px-4 pb-24 pt-2 md:px-8`}>{children}</div>;
}

export function Panel({ title, children, right }: { title?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 md:p-6">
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
      <div className="mx-auto mt-16 max-w-md rounded-2xl border border-line bg-surface p-8 text-center">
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
      ? "bg-ok/10 text-ok"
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
