"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { usePollar, WalletButton } from "@pollar/react";
import { APP_NAME } from "@/lib/config";
import { useMe, useOwnerChannel } from "@/lib/client";
import { CardDesk } from "@/components/card-desk";
import { SidebarSummary } from "@/components/sidebar-summary";
import { humanPhase } from "@/lib/agents/policy";

const NAV = [
  { href: "/agents", label: "Agents", match: (p: string) => p === "/agents" || p.startsWith("/agents/"), icon: "fleet" },
  { href: "/cards", label: "Cards", match: (p: string) => p === "/cards", icon: "card" },
  { href: "/audit", label: "History", match: (p: string) => p === "/audit", icon: "list" },
] as const;

type IconName = (typeof NAV)[number]["icon"];

function Icon({ name }: { name: IconName }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "fleet")
    return (
      <svg {...common}>
        <rect x="4" y="7" width="16" height="12" rx="3.5" />
        <path d="M12 7V4M9 12.5h.01M15 12.5h.01M9.5 16h5" />
      </svg>
    );
  if (name === "card")
    return (
      <svg {...common}>
        <rect x="3" y="5.5" width="18" height="13" rx="3" />
        <path d="M3 10h18M7 15h3" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
    </svg>
  );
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

/** The operator's live channel and card desk, mounted once for the signed-in app. */
function Live() {
  const { me } = useMe();
  useOwnerChannel(me?.profile.realtime_key);
  return <CardDesk />;
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { isAuthenticated } = usePollar();
  // The landing and sign-in pages carry their own nav.
  const bare = (path === "/" && !isAuthenticated) || path === "/signin";
  const withSidebar = isAuthenticated && !bare;
  const collapsed = useSyncExternalStore(subscribeSidebar, () => localStorage.getItem("sidebar") === "collapsed", () => false);
  const toggle = () => {
    localStorage.setItem("sidebar", collapsed ? "open" : "collapsed");
    window.dispatchEvent(new Event("sidebar"));
  };

  if (bare) return <main className="flex w-full flex-1 flex-col">{children}</main>;

  if (withSidebar)
    return (
      <div className="app-shell flex w-full flex-1">
        <Live />
        {/* sidebar (desktop): collapses to an icon rail, remembered per browser */}
        {/* The sidebar is a bento card floating in the margin: fixed outer frame, .surface card inside
            (.surface sets position: relative, so it can't be the fixed element itself). */}
        <aside className={`fixed inset-y-0 left-0 z-30 hidden p-3 transition-[width] duration-200 ease-out md:flex ${collapsed ? "w-[92px]" : "w-[268px]"}`}>
          <div className={`surface flex h-full w-full flex-col py-6 ${collapsed ? "px-3" : "px-5"}`}>
          <div className={`flex items-center ${collapsed ? "flex-col gap-4" : "justify-between"}`}>
            <Link href="/agents" className="px-1 text-[19px] font-semibold tracking-[-0.03em]" title={APP_NAME}>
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
          </div>
        </aside>

        <div className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out ${collapsed ? "md:pl-[92px]" : "md:pl-[268px]"}`}>
          {/* top bar (phones) */}
          <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur md:hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Link href="/agents" className="text-[18px] font-semibold tracking-[-0.03em]">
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

  // Signed out on an app page: a simple top bar with sign-in.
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

// ─── Shared pieces ─────────────────────────────────────────────────────────

export function Container({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto w-full ${narrow ? "max-w-2xl" : "max-w-5xl"} px-4 pb-24 pt-2 md:px-8`}>{children}</div>;
}

export function PageHead({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="bento-title text-[clamp(28px,3.2vw,38px)]">{title}</h1>
        {sub ? <div className="mt-1 max-w-xl text-[14px] text-muted">{sub}</div> : null}
      </div>
      {right ? <div className="flex flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function Panel({ title, children, right }: { title?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="surface p-5 md:p-6">
      {title ? (
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="bento-title text-[17px]">{title}</h2>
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
  small,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  kind?: "primary" | "ghost" | "danger";
  type?: "button" | "submit";
  className?: string;
  small?: boolean;
}) {
  const base = `inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${small ? "min-h-9 px-3.5 text-[13px]" : "min-h-11 px-5 text-sm"}`;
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

export function SignedOut({ what }: { what: string }) {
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

const TONE: Record<string, string> = {
  active: "chip-accent",
  ready: "chip-accent",
  delivered: "bg-ok/10 text-ok",
  suspended: "bg-alert/10 text-alert",
  failed: "bg-alert/10 text-alert",
  rejected: "bg-alert/10 text-alert",
  awaiting_approval: "bg-[var(--glow-1)]/60 text-ink",
  awaiting_payment: "bg-ink/8 text-ink",
  paid: "bg-ink/8 text-ink",
  issuing: "bg-ink/8 text-ink",
  pending: "bg-ink/8 text-ink",
};

/** A phase or status as a pill: "waiting for approval", "suspended", "ready". */
export function StatusPill({ status }: { status: string }) {
  const label = status === "active" ? "on" : status === "suspended" ? "paused" : status === "pending" ? "not set up" : humanPhase(status);
  return <span className={`num inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] uppercase tracking-wider ${TONE[status] ?? "bg-sunk text-muted"}`}>{label}</span>;
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  hint,
  prefix,
  inputMode,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  type?: string;
  hint?: ReactNode;
  prefix?: string;
  inputMode?: "decimal" | "text" | "url";
}) {
  return (
    <label className="block">
      <span className="text-xs text-muted">{label}</span>
      <span className="mt-1 flex min-h-11 items-center rounded-xl border border-line bg-paper/40 px-3 focus-within:border-ink">
        {prefix ? <span className="mr-1 text-[15px] text-muted">{prefix}</span> : null}
        <input
          type={type}
          value={value}
          readOnly={!onChange}
          inputMode={inputMode}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none"
        />
      </span>
      {hint ? <span className="mt-1 block text-[12px] text-muted">{hint}</span> : null}
    </label>
  );
}

/** Copies `text`; says "Copied" for a moment. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        });
      }}
      aria-live="polite"
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-95 ${done ? "scale-[1.04] border-ok/40 bg-ok/10 text-ok" : "border-line bg-surface text-ink hover:bg-sunk"}`}
    >
      {/* copy icon swaps to a tick for a moment */}
      <span className="relative grid size-3.5 place-items-center" aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`absolute size-3.5 transition-all duration-200 ${done ? "scale-50 opacity-0" : "scale-100 opacity-100"}`}>
          <rect x="8" y="8" width="12" height="12" rx="2.5" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={`absolute size-3.5 transition-all duration-200 ${done ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      {done ? "Copied" : label}
    </button>
  );
}

/** Spent against a limit, as a thin bar. */
/**
 * Budget used, as a row of vertical boxes: one box per slice of the budget. Spent
 * slices fill in (ink, then coral past 70%, red past 90%); the rest stay white.
 */
export function Meter({ used, limit, label, boxes = 20, height = 22 }: { used: number; limit: number; label?: string; boxes?: number; height?: number }) {
  const ratio = limit > 0 ? Math.min(1, Math.max(0, used / limit)) : 0;
  const pct = Math.round(ratio * 100);
  // Any spend lights the first box, so a small amount never looks like nothing.
  const filled = used > 0 ? Math.max(1, Math.round(ratio * boxes)) : 0;
  const fill = pct >= 90 ? "bg-alert" : pct >= 70 ? "bg-[var(--glow-2)]" : "bg-ink";
  return (
    <div className="min-w-0" role="meter" aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit} aria-label={label}>
      <div className="flex gap-[3px]" style={{ height }}>
        {Array.from({ length: boxes }, (_, i) => (
          <span
            key={i}
            className={`min-w-0 flex-1 rounded-[3px] ${i < filled ? fill : "border border-black/[0.10] bg-white shadow-[inset_0_1px_rgba(255,255,255,.9)]"}`}
          />
        ))}
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="surface px-6 py-12 text-center">
      <p className="bento-title text-[18px]">{title}</p>
      {children ? <div className="mx-auto mt-2 max-w-md text-[14px] text-muted">{children}</div> : null}
    </div>
  );
}
