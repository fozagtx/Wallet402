"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { RecordButton } from "@/components/record-button";
import { Button, Container, ErrorLine, hostOf, Panel, SignedOut } from "@/components/shell";
import { useApi } from "@/lib/client";
import { useAccount } from "@/lib/pollar/useAccount";

type Src = { url: string; state: "running" | "done" | "empty" | "failed"; error?: string | null; title?: string | null };

export default function NewProductView() {
  const { isAuthenticated } = useAccount();
  const { call, authedFetch } = useApi();
  const router = useRouter();
  const [brief, setBrief] = useState("");
  const [links, setLinks] = useState("");
  const [sources, setSources] = useState<Src[]>([]);
  const [productId, setProductId] = useState<string | null>(null);
  const [step, setStep] = useState<"idle" | "reading" | "building">("idle");
  const [error, setError] = useState<string | null>(null);
  const onText = useCallback((t: string) => setBrief((b) => (b ? `${b} ${t}` : t)), []);

  const urls = links
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  async function go() {
    setError(null);
    if (!brief.trim()) return setError("Say or type which skill to package.");
    if (!urls.length) return setError("Add at least one link to work you've done.");
    if (urls.length > 5) return setError("Up to 5 links.");
    try {
      let id = productId;
      if (!id) {
        id = (await call<{ product: { id: string } }>("/api/parse-product", { transcript: brief })).product.id;
        setProductId(id);
      }
      setStep("reading");
      setSources(urls.map((url) => ({ url, state: "running" })));
      const results = await Promise.all(
        urls.map((url, i) =>
          call<Src>(`/api/products/${id}/sources`, { url })
            .then((r) => ({ ...r, url }))
            .catch((e) => ({ url, state: "failed" as const, error: (e as Error).message }))
            .then((r) => {
              setSources((s) => s.map((x, j) => (j === i ? r : x)));
              return r;
            }),
        ),
      );
      if (!results.some((r) => r.state === "done" || r.state === "empty")) {
        setStep("idle");
        return setError("None of the links could be read. Use public pages: a portfolio, repo, case study or blog post.");
      }
      setStep("building");
      await call(`/api/products/${id}/build`, {});
      router.push(`/products/${id}`);
    } catch (e) {
      setError((e as Error).message);
      setStep("idle");
    }
  }

  if (!isAuthenticated) return <SignedOut what="make a product" />;
  return (
    <Container narrow>
      <h1 className="text-[28px] font-semibold tracking-tight">Turn a skill into a product</h1>
      <p className="mt-1 text-sm text-muted">For example: “Turn my landing page design process into a checklist for founders, twenty-five dollars.”</p>
      <div className="sticky top-0 z-20 -mx-4 mt-4 bg-paper/90 px-4 py-3 backdrop-blur md:static md:bg-transparent md:backdrop-blur-none">
        <RecordButton onText={onText} fetcher={authedFetch} label="Tap and describe the product" />
      </div>
      <div className="mt-2 flex flex-col gap-4">
        <Panel title="What you said">
          <textarea value={brief} onChange={(e) => setBrief(e.target.value)} rows={3} placeholder="Your words appear here. You can fix them, or type." className="w-full rounded-xl border border-line bg-paper/40 p-3 text-[15px] outline-none focus:border-ink" />
        </Panel>
        <Panel title="Your past work">
          <textarea
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            rows={4}
            inputMode="url"
            placeholder={"One link per line\nhttps://your-portfolio.com/case-study\nhttps://github.com/you/project"}
            className="num w-full rounded-xl border border-line bg-paper/40 p-3 text-xs outline-none focus:border-ink"
          />
          <p className="mt-1 text-[11px] text-muted">Firecrawl reads each page. The product is written only from what’s on them, and every section names its source.</p>
        </Panel>
        {sources.length ? (
          <Panel title={step === "building" ? "Writing the product from what was read…" : "Reading your work"}>
            <ul className="flex flex-col gap-2">
              {sources.map((s) => (
                <li key={s.url} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
                  <span className="num truncate text-xs">{s.title || hostOf(s.url)}</span>
                  <span className={`num shrink-0 text-[11px] ${s.state === "done" ? "text-ok" : s.state === "failed" ? "text-alert" : "text-muted"}`}>
                    {s.state === "running" ? "reading…" : s.state === "empty" ? "thin" : s.state === "failed" ? s.error || "failed" : "done"}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
        <ErrorLine>{error}</ErrorLine>
        <Button onClick={go} disabled={step !== "idle"} className="w-full sm:w-auto">
          {step === "reading" ? "Reading your work…" : step === "building" ? "Building…" : "Build my product"}
        </Button>
      </div>
    </Container>
  );
}
