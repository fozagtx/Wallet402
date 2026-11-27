"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, ErrorLine, Panel, SignedOut, StatusPill } from "@/components/shell";
import { useApi, useMe, useOwnerChannel } from "@/lib/client";
import { displayStatus, fmtUsd, type DisplayStatus, type InvoiceStatus } from "@/lib/money";
import { PageLoader } from "@/components/page-loader";
import { useAccount } from "@/lib/pollar/useAccount";
import { VoiceOrb } from "@/components/voice-orb";

type Row = {
  id: string;
  number: string;
  status: InvoiceStatus;
  total_cents: number;
  due_date: string | null;
  client_hint: string | null;
  work_title: string | null;
  payment_link: string | null;
  paid_at: string | null;
  clients: { legal_name: string | null } | null;
  payments: { provider: string; state: string }[];
};

const FILTERS: (DisplayStatus | "all")[] = ["all", "draft", "sent", "overdue", "paid"];

export default function ListView() {
  const { isAuthenticated } = useAccount();
  const { call } = useApi();
  const { me, setMe } = useMe();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<DisplayStatus | "all">("all");
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(() => {
    call<{ invoices: Row[] }>("/api/invoices").then((r) => setRows(r.invoices), (e) => setError(e.message));
  }, [call]);
  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);

  // Realtime: the payment handler broadcasts; the row flips without a refresh.
  const onEvent = useCallback(
    (event: string, p: Record<string, unknown>) => {
      if (event === "invoice") {
        setRows((rs) => rs?.map((r) => (r.id === p.id ? { ...r, status: (p.status as InvoiceStatus) ?? r.status, payments: p.provider ? [...r.payments, { provider: String(p.provider), state: "confirmed" }] : r.payments } : r)) ?? rs);
        if (p.status === "paid") setFlash("Payment received. Invoice marked paid.");
        else if (p.mismatch) setFlash("A payment arrived for the wrong amount. The invoice stays sent.");
        load();
      }
      if (event === "sale") setFlash(`Sold: ${String(p.title ?? "a product")}.`);
    },
    [load],
  );
  const live = useOwnerChannel(me?.profile.realtime_key, onEvent);

  const shown = useMemo(
    () => (rows ?? []).map((r) => ({ ...r, display: displayStatus(r.status, r.due_date) })).filter((r) => filter === "all" || r.display === filter),
    [rows, filter],
  );

  if (!isAuthenticated) return <SignedOut what="see your invoices" />;

  return (
    // One screen on desktop: the header stays put and only the list scrolls.
    <div className="mx-auto flex w-full max-w-5xl flex-col px-4 pb-6 md:h-[calc(100dvh-24px)] md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Invoices</h1>
          <p className="num mt-1 flex items-center gap-1.5 text-[11px] text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-ok" : "bg-muted/50"}`} />
            {live ? "Live: payments show up here as they land" : "Not live: refresh to see new payments"}
          </p>
        </div>
        <Link href="/invoices/new" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85">
          New invoice
        </Link>
      </div>

      {flash ? (
        <div role="status" className="mt-5 rounded-xl border border-ok/30 bg-ok/5 px-4 py-3 text-sm text-ok">
          {flash}
        </div>
      ) : null}

      {me ? <Payout me={me} onSaved={(p) => setMe({ ...me, profile: p })} /> : null}

      <div className="mt-5 grid gap-4 md:min-h-0 md:flex-1 md:grid-cols-[minmax(0,1fr)_260px]">
      <section className="surface flex flex-col p-3 md:min-h-0">
      <div className="flex gap-1 overflow-x-auto pb-2" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`min-h-10 shrink-0 rounded-full px-4 text-sm capitalize ${filter === f ? "bg-ink text-surface" : "border border-line bg-surface text-muted hover:text-ink"}`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="-mx-1 px-1 md:min-h-0 md:flex-1 md:overflow-y-auto">
        <ErrorLine>{error}</ErrorLine>
        {rows === null && !error ? <PageLoader /> : null}
        {rows && rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-[15px]">No invoices yet.</p>
            <Link href="/invoices/new" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface">
              Create your first invoice by voice
            </Link>
          </div>
        ) : null}
        {rows && rows.length > 0 && shown.length === 0 ? <p className="text-sm text-muted">No {filter} invoices.</p> : null}
        <ul className="flex flex-col divide-y divide-line">
          {shown.map((r) => (
            <li key={r.id}>
              <Link href={`/invoices/${r.id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-sunk">
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-medium">{r.clients?.legal_name || r.client_hint || "No client yet"}</div>
                  <div className="num mt-0.5 truncate text-[11px] text-muted">
                    {r.number} · {r.work_title || "Work"} · {r.due_date ? `due ${r.due_date}` : "no due date"}
                    {r.status === "paid" && r.payments.some((p) => p.provider === "x402" && p.state === "confirmed") ? " · paid by an agent" : ""}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="num text-[15px]">{fmtUsd(r.total_cents)}</span>
                  <StatusPill status={r.display} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      </section>

      <aside className="surface hidden flex-col items-center justify-center gap-4 p-5 text-center md:flex">
        <VoiceOrb size={180} />
        <div>
          <p className="text-[15px] font-medium">Say your next invoice</p>
          <p className="mt-1 text-xs text-muted">Who it’s for, the work, the amount. Done in seconds.</p>
        </div>
        <Link href="/invoices/new" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-surface hover:bg-ink/85">
          Start talking
        </Link>
      </aside>
      </div>
    </div>
  );
}

function Payout({ me, onSaved }: { me: NonNullable<ReturnType<typeof useMe>["me"]>; onSaved: (p: NonNullable<ReturnType<typeof useMe>["me"]>["profile"]) => void }) {
  const { call } = useApi();
  const [open, setOpen] = useState(!me.profile.payout_wallet || !me.profile.display_name);
  const [name, setName] = useState(me.profile.display_name);
  const [wallet, setWallet] = useState(me.profile.payout_wallet ?? me.wallets[0] ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!open)
    return (
      <p className="mt-5 text-xs text-muted">
        Paid to <span className="num text-ink">{short(me.profile.payout_wallet)}</span> as {me.profile.display_name || "you"} ·{" "}
        <button className="underline underline-offset-2" onClick={() => setOpen(true)}>
          change
        </button>
      </p>
    );
  return (
    <div className="mt-5">
      <Panel title="Where you get paid">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs text-muted">Your name on invoices</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-paper/40 px-3" />
          </label>
          <label className="block">
            <span className="text-xs text-muted">Solana wallet that receives USDC</span>
            <input value={wallet} onChange={(e) => setWallet(e.target.value)} className="num mt-1 min-h-11 w-full rounded-xl border border-line bg-paper/40 px-3 text-sm" />
          </label>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                const r = await call<{ profile: typeof me.profile }>("/api/me", { display_name: name, payout_wallet: wallet }, "PATCH");
                onSaved(r.profile);
                setOpen(false);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Save
          </Button>
          <ErrorLine>{error}</ErrorLine>
        </div>
      </Panel>
    </div>
  );
}

const short = (a: string | null) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : "no wallet");
