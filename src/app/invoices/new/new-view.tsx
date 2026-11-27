"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { RecordButton } from "@/components/record-button";
import { Button, ErrorLine, Panel, SignedOut } from "@/components/shell";
import { ApiError, useApi } from "@/lib/client";
import { useAccount } from "@/lib/pollar/useAccount";

type Job = "client" | "scope_rate" | "proof";
type JobState = { state: "idle" | "running" | "done" | "empty" | "failed"; error?: string; filled?: string[] };
const JOB_LABEL: Record<Job, string> = { client: "Client details", scope_rate: "Scope and rate", proof: "Proof of delivery" };

const isUrl = (s: string) => {
  try {
    const u = new URL(s.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};

export default function NewView() {
  const { isAuthenticated } = useAccount();
  const { call, authedFetch } = useApi();
  const router = useRouter();
  const [transcript, setTranscript] = useState("");
  const [clientUrl, setClientUrl] = useState("");
  const [workUrl, setWorkUrl] = useState("");
  const [pasteClient, setPasteClient] = useState<string | null>(null);
  const [pasteWork, setPasteWork] = useState<string | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [jobs, setJobs] = useState<Record<Job, JobState>>({ client: { state: "idle" }, scope_rate: { state: "idle" }, proof: { state: "idle" } });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onText = useCallback((text: string) => setTranscript((t) => (t ? `${t} ${text}` : text)), []);
  const setJob = (j: Job, s: JobState) => setJobs((all) => ({ ...all, [j]: s }));

  const runJob = async (id: string, job: Job, source: { url?: string; text?: string }) => {
    setJob(job, { state: "running" });
    try {
      const r = source.text
        ? await call<JobState>("/api/extract/paste", { invoice_id: id, job, text: source.text })
        : await call<JobState>("/api/extract", { invoice_id: id, job, url: source.url });
      setJob(job, r);
      return r.state;
    } catch (e) {
      setJob(job, { state: "failed", error: (e as Error).message });
      return "failed";
    }
  };

  const clientSource = () => (pasteClient !== null ? { text: pasteClient } : { url: clientUrl.trim() });
  const workSource = () => (pasteWork !== null ? { text: pasteWork } : { url: workUrl.trim() });

  const linksOk =
    (pasteClient !== null ? pasteClient.trim().length >= 20 : isUrl(clientUrl)) && (pasteWork !== null ? pasteWork.trim().length >= 20 : isUrl(workUrl));

  async function fetchDetails() {
    setError(null);
    if (!transcript.trim()) return setError("Record the invoice or type it first.");
    if (!linksOk) return setError("Add both links (starting with https://), or paste the page text instead.");
    setBusy(true);
    try {
      let id = invoiceId;
      if (!id) {
        const r = await call<{ invoice: { id: string } }>("/api/parse", { transcript });
        id = r.invoice.id;
        setInvoiceId(id);
      }
      const results = await Promise.all([runJob(id, "client", clientSource()), runJob(id, "scope_rate", clientSource()), runJob(id, "proof", workSource())]);
      if (!results.includes("failed")) router.push(`/invoices/${id}`);
    } catch (e) {
      setError(e instanceof ApiError && e.code === "unclear" ? e.message : (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function retry(job: Job, text: string) {
    if (!invoiceId) return;
    await runJob(invoiceId, job, { text });
  }

  if (!isAuthenticated) return <SignedOut what="create an invoice" />;

  const started = Object.values(jobs).some((j) => j.state !== "idle");

  return (
    // One screen on desktop: speak on the left, links and the button on the right.
    <div className="mx-auto flex w-full max-w-5xl flex-col px-4 pb-6 md:h-[calc(100dvh-24px)] md:px-8">
      <h1 className="text-[28px] font-semibold tracking-tight">New invoice</h1>
      <p className="mt-1 text-sm text-muted">Say who it’s for, the work, and the amount. “Invoice Acme for the landing page, eight hundred dollars, due in seven days.”</p>

      <div className="mt-4 grid gap-4 md:min-h-0 md:flex-1 md:grid-cols-2">
        <section className="surface flex flex-col p-5 md:min-h-0">
          <div className="flex justify-center py-2">
            <RecordButton onText={onText} fetcher={authedFetch} label="Tap and say the invoice" size={200} />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[13px] font-medium text-muted">What you said</span>
            {transcript ? (
              <button className="text-xs text-muted underline" onClick={() => setTranscript("")}>
                Clear
              </button>
            ) : null}
          </div>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={3}
            placeholder="Your words appear here. You can fix them, or type instead."
            className="mt-1 w-full resize-none rounded-xl border border-line bg-paper/40 p-3 text-[15px] outline-none focus:border-ink md:min-h-0 md:flex-1"
          />
        </section>

        <section className="flex flex-col gap-4 md:min-h-0">
          <div className="flex flex-col gap-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
            <Panel title="Links">
              <LinkOrPaste
                label="Client website or job post"
                hint="Where the client's name, email and the agreed rate are"
                url={clientUrl}
                setUrl={setClientUrl}
                paste={pasteClient}
                setPaste={setPasteClient}
              />
              <div className="h-3" />
              <LinkOrPaste label="Delivered work" hint="A live site, repo, design preview or published page" url={workUrl} setUrl={setWorkUrl} paste={pasteWork} setPaste={setPasteWork} />
            </Panel>

            {started ? (
              <Panel title="Reading the pages with Firecrawl">
                <ul className="flex flex-col gap-2">
                  {(Object.keys(JOB_LABEL) as Job[]).map((j) => (
                    <JobRow key={j} label={JOB_LABEL[j]} s={jobs[j]} onPaste={(text) => retry(j, text)} />
                  ))}
                </ul>
                {invoiceId && Object.values(jobs).every((j) => j.state !== "running") ? (
                  <div className="mt-4">
                    <Button kind="ghost" onClick={() => router.push(`/invoices/${invoiceId}`)}>
                      Review with what was found
                    </Button>
                  </div>
                ) : null}
              </Panel>
            ) : null}
          </div>

          <ErrorLine>{error}</ErrorLine>
          <Button onClick={fetchDetails} disabled={busy || !transcript.trim()} className="w-full">
            {busy ? "Fetching details…" : invoiceId ? "Fetch again" : "Fetch details"}
          </Button>
        </section>
      </div>
    </div>
  );
}

function LinkOrPaste({
  label,
  hint,
  url,
  setUrl,
  paste,
  setPaste,
}: {
  label: string;
  hint: string;
  url: string;
  setUrl: (v: string) => void;
  paste: string | null;
  setPaste: (v: string | null) => void;
}) {
  const bad = url.trim() !== "" && !isUrl(url);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-muted">{label}</span>
        <button className="min-h-11 text-xs text-muted underline underline-offset-2" onClick={() => setPaste(paste === null ? "" : null)}>
          {paste === null ? "Page needs a login? Paste its text" : "Use a link instead"}
        </button>
      </div>
      {paste === null ? (
        <>
          <input
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://"
            className={`min-h-11 w-full rounded-xl border bg-paper/40 px-3 text-[15px] outline-none focus:border-ink ${bad ? "border-alert/50" : "border-line"}`}
          />
          <p className={`mt-1 text-[11px] ${bad ? "text-alert" : "text-muted"}`}>{bad ? "That isn't a web link. It should start with https://" : hint}</p>
        </>
      ) : (
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={4}
          placeholder="Paste the contract, job post or page text"
          className="w-full rounded-xl border border-line bg-paper/40 p-3 text-sm outline-none focus:border-ink"
        />
      )}
    </div>
  );
}

function JobRow({ label, s, onPaste }: { label: string; s: JobState; onPaste: (text: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const tone = s.state === "done" ? "text-ok" : s.state === "failed" ? "text-alert" : "text-muted";
  const word = { idle: "waiting", running: "reading…", done: `done${s.filled?.length ? ` · ${s.filled.length} filled` : ""}`, empty: "read, nothing usable found", failed: "failed" }[s.state];
  return (
    <li className="rounded-xl border border-line px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">{label}</span>
        <span className={`num text-[11px] ${tone}`}>{word}</span>
      </div>
      {s.state === "failed" ? (
        <div className="mt-2">
          <p className="text-xs text-alert">{s.error}</p>
          {text === null ? (
            <button className="mt-1 min-h-11 text-xs underline underline-offset-2" onClick={() => setText("")}>
              Paste the text for this one instead
            </button>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className="w-full rounded-xl border border-line bg-paper/40 p-3 text-sm" placeholder="Paste the page text" />
              <Button kind="ghost" disabled={text.trim().length < 20} onClick={() => onPaste(text)}>
                Fill from pasted text
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </li>
  );
}
