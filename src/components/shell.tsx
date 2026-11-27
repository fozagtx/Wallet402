"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { usePollar, WalletButton } from "@pollar/react";
import { APP_NAME } from "@/lib/config";
import { SidebarSummary } from "@/components/sidebar-summary";

const NAV = [
  { href: "/invoices", label: "Invoices", match: (p: string) => p === "/invoices" || (p.startsWith("/invoices/") && p !== "/invoices/new"), icon: "grid" },
  { href: "/invoices/new", label: "New invoice", match: (p: string) => p === "/invoices/new", icon: "plus" },
] as const;

function Icon({ name }: { name: (typeof NAV)[number]["icon"] }) {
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
  return null;
}

// Sidebar open/collapsed, remembered in this browser.
function subscribeSidebar(cb: () => void) {
  window.addEventListener("sidebar", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("sidebar", cb);
    window.removeEventListener("storage", cb);
  };
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { isAuthenticated } = usePollar();
  // The landing and sign-in pages carry their own nav; a client's pay page stays clean.
  const bare = (path === "/" && !isAuthenticated) || path === "/signin";
  const withSidebar = isAuthenticated && !bare && !path.startsWith("/pay/");
  const collapsed = useSyncExternalStore(subscribeSidebar, () => localStorage.getItem("sidebar") === "collapsed", () => false);
  const toggle = () => {
    localStorage.setItem("sidebar", collapsed ? "open" : "collapsed");
    window.dispatchEvent(new Event("sidebar"));
  };

  if (bare) return <main className="flex w-full flex-1 flex-col">{children}</main>;

  if (withSidebar)
    return (
      <div className="flex w-full flex-1">
        {/* sidebar (desktop): collapses to an icon rail, remembered per browser */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface py-6 transition-[width,padding] duration-200 ease-out md:flex ${collapsed ? "w-[76px] px-3" : "w-64 px-5"}`}
        >
          <div className={`flex items-center ${collapsed ? "flex-col gap-4" : "justify-between"}`}>
            <Link href="/invoices" className="px-1 text-[19px] font-semibold tracking-[-0.03em]" title={APP_NAME}>
              {collapsed ? APP_NAME[0] : APP_NAME}
            </Link>
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              className="grid h-9 w-9 place-items-center rounded-[10px] text-ink/60 transition-colors hover:bg-sunk hover:text-ink"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
                <path d="M9.5 4.5v15" />
                <path d={collapsed ? "M13.5 10l2 2-2 2" : "M16 10l-2 2 2 2"} />
              </svg>
            </button>
          </div>

          <div className={`mt-8 px-1 text-[11px] font-medium uppercase tracking-wider text-muted ${collapsed ? "sr-only" : ""}`}>Menu</div>
          <nav className={`flex flex-col gap-1.5 ${collapsed ? "mt-8 items-center" : "mt-3"}`}>
            {NAV.map((s) => {
              const on = s.match(path);
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  title={collapsed ? s.label : undefined}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-[11px] text-[14px] font-medium transition-colors ${collapsed ? "w-11 justify-center" : "gap-3 px-3"} ${on ? "bg-ink text-surface" : "text-ink/70 hover:bg-sunk hover:text-ink"}`}
                >
                  <Icon name={s.icon} />
                  <span className={collapsed ? "sr-only" : ""}>{s.label}</span>
                </Link>
              );
            })}
          </nav>

          {collapsed ? null : (
            <div className="mt-8">
              <SidebarSummary />
            </div>
          )}

          {/* Account menu opens upward, inside the sidebar (see .sidebar-wallet in globals.css). */}
          <div className={`sidebar-wallet relative z-40 mt-auto border-t border-line pt-5 ${collapsed ? "flex justify-center" : ""}`}>
            {collapsed ? (
              <button type="button" onClick={toggle} title="Wallet" aria-label="Expand sidebar to open your wallet" className="grid h-11 w-11 place-items-center rounded-full bg-ink text-surface hover:bg-ink/85">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="3.5" y="6" width="17" height="13" rx="3" />
                  <path d="M3.5 10h17M16 14.5h1.5" />
                </svg>
              </button>
            ) : (
              <WalletButton />
            )}
          </div>
        </aside>

        <div className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out ${collapsed ? "md:pl-[76px]" : "md:pl-64"}`}>
          {/* top bar (phones) */}
          <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur md:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Link href="/invoices" className="text-[18px] font-semibold tracking-[-0.03em]">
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
