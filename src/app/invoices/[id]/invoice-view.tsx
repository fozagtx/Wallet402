"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RecordButton } from "@/components/record-button";
import { Button, Container, ErrorLine, Field, hostOf, Panel, SignedOut, SourceTag, StatusPill } from "@/components/shell";
import { useApi, useMe, useOwnerChannel } from "@/lib/client";
import { EXPLORER } from "@/lib/config";
import { displayStatus, fmtUsd, itemsTotal } from "@/lib/money";
import { PageLoader } from "@/components/page-loader";
import { useAccount } from "@/lib/pollar/useAccount";
import { useVoice } from "@/lib/voice/useVoice";

type Prov = Record<string, { source_url: string | null; origin: string }>;
type Item = { description: string; quantity: number; unit_rate_cents: number; source_url?: string | null };
type Detail = {
  invoice: {
    id: string;
    number: string;
    status: "draft" | "sent" | "paid" | "cancelled";
    total_cents: number;
    spoken_total_cents: number | null;
    source_total_cents: number | null;
    total_choice: "spoken" | "source" | null;
    due_date: string | null;
    voice_transcript: string | null;
    client_hint: string | null;
    work_title: string | null;
    work_url: string | null;
    work_date: string | null;
    work_description: string | null;
    provenance: Prov;
    payment_link: string | null;
    pay_token: string | null;
    tx_ref: string | null;
    paid_at: string | null;
  };
  client: { legal_name: string | null; email: string | null; address: string | null; presence_flag: string; source_url: string | null } | null;
  line_items: (Item & { amount_cents: number })[];
  extractions: { job_type: string; source_url: string | null; state: string; error: string | null }[];
  payments: { provider: string; provider_ref: string; amount_base: number; state: string; confirmed_at: string }[];
  mismatch: boolean;
};

type Form = {
  legal_name: string;
  email: string;
  address: string;
  work_title: string;
  work_url: string;
  due_date: string;
  items: { description: string; quantity: string; rate: string; source_url?: string | null }[];
};

const toForm = (d: Detail): Form => ({
  legal_name: d.client?.legal_name ?? "",
  email: d.client?.email ?? "",
  address: d.client?.address ?? "",
  work_title: d.invoice.work_title ?? "",
  work_url: d.invoice.work_url ?? "",
  due_date: d.invoice.due_date ?? "",
  items: d.line_items.map((l) => ({ description: l.description, quantity: String(l.quantity), rate: (l.unit_rate_cents / 100).toFixed(2), source_url: l.source_url })),
});

const formItems = (f: Form): Item[] =>
  f.items.map((i) => ({ description: i.description, quantity: Number(i.quantity), unit_rate_cents: Math.round(Number(i.rate) * 100), source_url: i.source_url ?? null }));

export default function InvoiceView() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAccount();
  const { call, authedFetch } = useApi();
  const { me } = useMe();
  const voice = useVoice(authedFetch);
  const [d, setD] = useState<Detail | null>(null);
  const [f, setF] = useState<Form | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [heard, setHeard] = useState(false);
  const [copied, setCopied] = useState(false);

  const apply = (r: Detail) => {
    setD(r);
    setF(toForm(r));
    setDirty(false);
  };
  const load = useCallback(() => call<Detail>(`/api/invoices/${id}`).then(apply, (e) => setError(e.message)), [call, id]);
  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);

  const onEvent = useCallback((event: string, p: Record<string, unknown>) => {
    if (event === "invoice" && p.id === id) load();
  }, [id, load]);
  useOwnerChannel(me?.profile.realtime_key, onEvent);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => (x ? { ...x, [k]: v } : x));
    setDirty(true);
    setHeard(false);
  };

  async function save(): Promise<Detail | null> {
    if (!f || !d) return null;
    if (!dirty) return d;
    setBusy("save");
    setError(null);
    try {
      const r = await call<Detail>(
        `/api/invoices/${id}`,
        {
          client: { legal_name: f.legal_name, email: f.email, address: f.address },
          invoice: { work_title: f.work_title, work_url: f.work_url, due_date: f.due_date },
          line_items: formItems(f),
        },
        "PATCH",
      );
      apply(r);
      return r;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function choose(choice: "spoken" | "source") {
    setBusy("choose");
    setError(null);
    try {
      apply(await call<Detail>(`/api/invoices/${id}`, { total_choice: choice }, "PATCH"));
      setHeard(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function readBack() {
    const saved = await save();
    if (!saved) return;
    setError(null);
    try {
      await voice.readBack({ kind: "invoice", id });
      setHeard(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function confirm() {
    setBusy("confirm");
    setError(null);
    try {
      await call("/api/payment-link", { invoice_id: id });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const onSpoken = useCallback(
    (text: string) => {
      const t = text.toLowerCase();
      if (/\b(confirm|confirmed|yes|send it)\b/.test(t)) confirm();
      else if (/\bedit\b/.test(t)) setHeard(false);
      else setError(`Heard “${text}”. Say confirm, or tap Edit.`);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id],
  );

  if (!isAuthenticated) return <SignedOut what="see this invoice" />;
  if (!d || !f)
    return (
      <Container narrow>
        <ErrorLine>{error}</ErrorLine>
        {!error ? <PageLoader /> : null}
      </Container>
    );

  const inv = d.invoice;
  const prov = inv.provenance;
  const draft = inv.status === "draft";
  const total = itemsTotal(formItems(f).filter((i) => i.quantity > 0 && i.unit_rate_cents >= 0));
  const failed = d.extractions.filter((e) => e.state === "failed");
  const nameDiffers = inv.client_hint && f.legal_name && !f.legal_name.toLowerCase().includes(inv.client_hint.toLowerCase());
  const scopeUrl = prov.line_items?.source_url ?? d.extractions.find((e) => e.job_type === "scope_rate")?.source_url ?? null;

  return (
    <Container narrow>
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link href="/invoices" className="text-xs text-muted hover:text-ink">← Invoices</Link>
          <h1 className="mt-1 flex items-center gap-3 text-[26px] font-semibold tracking-tight">
            {inv.number} <StatusPill status={displayStatus(inv.status, inv.due_date)} />
          </h1>
        </div>
        <span className="num text-xl">{fmtUsd(draft ? total : inv.total_cents)}</span>
      </div>

      {inv.voice_transcript ? <p className="mt-3 text-[17px] font-medium tracking-tight text-ink/80">“{inv.voice_transcript}”</p> : null}

      <div className="mt-5 flex flex-col gap-4">
        {d.mismatch && draft ? (
          <div role="alert" className="rounded-2xl border border-alert/40 bg-alert/5 p-4">
            <p className="text-sm font-medium text-alert">What you said and the job post disagree on the total. Pick one before sending.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Button kind="ghost" disabled={!!busy} onClick={() => choose("spoken")}>
                You said {fmtUsd(inv.spoken_total_cents)}
              </Button>
              <Button kind="ghost" disabled={!!busy} onClick={() => choose("source")}>
                {scopeUrl ? hostOf(scopeUrl).split("/")[0] : "Source"} says {fmtUsd(inv.source_total_cents)}
              </Button>
            </div>
          </div>
        ) : null}

        {failed.length && draft ? (
          <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-muted">
            {failed.length} page{failed.length > 1 ? "s" : ""} couldn’t be read ({failed.map((e) => e.error).filter(Boolean).join("; ")}). Those fields are marked missing. Fill them in, or{" "}
            <Link href="/invoices/new" className="underline">start again with pasted text</Link>.
          </p>
        ) : null}

        <Panel title="Bill to" right={d.client?.presence_flag === "missing" ? <span className="num text-[11px] text-alert">no public presence found: ask for a deposit</span> : null}>
          <div className="grid gap-3">
            <Field label="Client legal name" value={f.legal_name} onChange={draft ? (v) => set("legal_name", v) : undefined} source={prov["client.legal_name"]?.source_url} origin={prov["client.legal_name"]?.origin} missing={!f.legal_name} />
            {nameDiffers ? <p className="-mt-2 text-[11px] text-muted">You said “{inv.client_hint}”.</p> : null}
            <Field label="Email" type="email" value={f.email} onChange={draft ? (v) => set("email", v) : undefined} source={prov["client.email"]?.source_url} origin={prov["client.email"]?.origin} missing={!f.email} />
            <Field label="Billing address" value={f.address} onChange={draft ? (v) => set("address", v) : undefined} source={prov["client.address"]?.source_url} origin={prov["client.address"]?.origin} missing={!f.address} />
          </div>
        </Panel>

        <Panel title="Work">
          <div className="grid gap-3">
            <Field label="Work title" value={f.work_title} onChange={draft ? (v) => set("work_title", v) : undefined} source={prov.work_title?.source_url} origin={prov.work_title?.origin} missing={!f.work_title} />
            <Field label="Proof of delivery link" value={f.work_url} onChange={draft ? (v) => set("work_url", v) : undefined} source={prov.work_url?.source_url} origin={prov.work_url?.origin} missing={!f.work_url} />
            {inv.work_description || inv.work_date ? (
              <p className="text-xs text-muted">
                {inv.work_description}
                {inv.work_date ? ` · ${inv.work_date}` : ""}
              </p>
            ) : null}
            <Field label="Due date" type="date" value={f.due_date} onChange={draft ? (v) => set("due_date", v) : undefined} source={prov.due_date?.source_url} origin={prov.due_date?.origin} missing={!f.due_date} />
          </div>
        </Panel>

        <Panel title="Line items" right={<SourceTag source={prov.line_items?.source_url ?? prov.total?.source_url} origin={prov.line_items?.origin ?? prov.total?.origin} missing={!f.items.length} />}>
          <ul className="flex flex-col gap-3">
            {f.items.map((it, i) => (
              <li key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1fr_80px_110px_auto]">
                <input
                  aria-label="Description"
                  value={it.description}
                  readOnly={!draft}
                  onChange={(e) => set("items", f.items.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
                  className="col-span-2 min-h-11 rounded-lg border border-line bg-paper/40 px-2 text-sm sm:col-span-1"
                />
                <input
                  aria-label="Quantity"
                  inputMode="decimal"
                  value={it.quantity}
                  readOnly={!draft}
                  onChange={(e) => set("items", f.items.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))}
                  className="num min-h-11 rounded-lg border border-line bg-paper/40 px-2 text-sm"
                />
                <input
                  aria-label="Rate in dollars"
                  inputMode="decimal"
                  value={it.rate}
                  readOnly={!draft}
                  onChange={(e) => set("items", f.items.map((x, j) => (j === i ? { ...x, rate: e.target.value } : x)))}
                  className="num min-h-11 rounded-lg border border-line bg-paper/40 px-2 text-sm"
                />
                {draft ? (
                  <button aria-label="Remove line" className="min-h-11 px-2 text-sm text-muted hover:text-alert" onClick={() => set("items", f.items.filter((_, j) => j !== i))}>
                    ×
                  </button>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
          {draft ? (
            <button className="mt-3 min-h-11 text-sm text-muted underline underline-offset-2" onClick={() => set("items", [...f.items, { description: "", quantity: "1", rate: "0.00" }])}>
              Add a line
            </button>
          ) : null}
          <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-sm text-muted">Total, paid in USDC</span>
            <span className="num text-lg">{fmtUsd(draft ? total : inv.total_cents)}</span>
          </div>
        </Panel>

        <ErrorLine>{error}</ErrorLine>

        {draft ? (
          <Panel title="Confirm by voice">
            {voice.lastSpoken && heard ? <p className="mb-4 text-[17px] font-medium tracking-tight leading-snug">“{voice.lastSpoken}”</p> : null}
            <div className="flex flex-wrap gap-2">
              {dirty ? (
                <Button kind="ghost" disabled={!!busy} onClick={save}>
                  {busy === "save" ? "Saving…" : "Save changes"}
                </Button>
              ) : null}
              <Button kind={heard ? "ghost" : "primary"} disabled={!!busy || voice.speaking || d.mismatch} onClick={readBack}>
                {voice.speaking ? "Reading…" : heard ? "Read it again" : "Read back to me"}
              </Button>
              {heard ? (
                <>
                  <Button disabled={!!busy || d.mismatch} onClick={confirm}>
                    {busy === "confirm" ? "Creating link…" : "Confirm and create payment link"}
                  </Button>
                  <Button kind="ghost" onClick={() => setHeard(false)}>
                    Edit
                  </Button>
                </>
              ) : null}
            </div>
            {heard ? (
              <div className="mt-5">
                <RecordButton onText={onSpoken} fetcher={authedFetch} label="Or tap and say “confirm”" />
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted">You hear the client, total, currency and due date before anything is sent.</p>
            )}
          </Panel>
        ) : null}

        {inv.status === "sent" && inv.payment_link ? (
          <Panel title="Payment link">
            <p className="mono break-all rounded-xl bg-sunk px-3 py-3 text-xs">{inv.payment_link}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={async () => {
                  await navigator.clipboard.writeText(inv.payment_link!);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </Button>
              <a href={inv.payment_link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-5 text-sm hover:bg-sunk">
                Open payment page
              </a>
            </div>
            <p className="mt-3 text-xs text-muted">
              Send it to the client yourself. People pay on the page. Agents can pay the same invoice over x402 at{" "}
              <span className="mono break-all">{inv.payment_link.replace("/pay/", "/api/pay/")}/x402</span>. This page updates by itself when the payment lands.
            </p>
            {d.payments.some((p) => p.state === "mismatch") ? (
              <p className="mt-3 text-xs text-alert">A payment arrived for a different amount, so the invoice is still unpaid. It’s recorded for review.</p>
            ) : null}
            <div className="mt-4">
              <Button kind="danger" onClick={() => call(`/api/invoices/${id}`, { status: "cancelled" }, "PATCH").then(load, (e) => setError(e.message))}>
                Cancel invoice
              </Button>
            </div>
          </Panel>
        ) : null}

        {inv.status === "paid" ? (
          <Panel title="Paid">
            <p className="text-sm">
              Paid {inv.paid_at ? new Date(inv.paid_at).toLocaleString() : ""}
              {d.payments.find((p) => p.state === "confirmed")?.provider === "x402" ? " by an AI agent over x402" : ""}.
            </p>
            {inv.tx_ref ? (
              <a href={EXPLORER(inv.tx_ref)} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs underline underline-offset-4">
                View the transaction on Solana Explorer ↗
              </a>
            ) : null}
          </Panel>
        ) : null}
      </div>
    </Container>
  );
}
