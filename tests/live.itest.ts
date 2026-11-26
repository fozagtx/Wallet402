// Live integration run against the real Supabase, Firecrawl, SERV and Solana devnet.
// npx vitest run --config tests/vitest.live.ts
import { afterAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
Object.assign(process.env, parseEnv(readFileSync(".env.local", "utf8"))); // the file wins over the shell

const { db, ensureProfile } = await import("@/lib/db/server");
const { parseInvoiceTranscript } = await import("@/lib/agent/tasks");
const { scrape } = await import("@/lib/firecrawl");
const inv = await import("@/lib/invoices");
const pay = await import("@/lib/payments");
const { centsToBase } = await import("@/lib/money");

// A real devnet USDC transfer: 20 USDC to this owner.
const TX = { sig: "2ZbyC6FRQUVEHZhe8zQVMXjBCJCrtGGk11B47MNKbQNhkof51sz54ReBJiUV9PSXT5Gf67ytitLnetJdU9p1uMhj", owner: "D92y9xXSjeVSavPaKdwHnVXLWG2EQXsT5U6cT1Ys6tU6", base: 20_000_000n, blockTime: 1795699878 };
const OWNER = `itest-${Date.now()}`;
const OTHER = `itest-other-${Date.now()}`;
const today = new Date().toISOString().slice(0, 10);
const log = (...a: unknown[]) => console.log("   ", ...a);

afterAll(async () => {
  await db().from("profiles").delete().in("id", [OWNER, OTHER]);
});

describe("live", () => {
  let id = "";
  let token = "";

  it("parses a spoken invoice with SERV and creates a draft", async () => {
    await ensureProfile(OWNER, [TX.owner]);
    const transcript = "Invoice Firecrawl for the landing page, twenty dollars, due in seven days.";
    const d = await parseInvoiceTranscript(transcript, today);
    log("draft:", JSON.stringify(d));
    expect(d.understood).toBe(true);
    expect(d.total).toBe(20);
    const row = await inv.createDraft(OWNER, transcript, d, today);
    id = row.id;
    expect(row.spoken_total_cents).toBe(2000);
    expect(row.due_date).not.toBeNull();
  }, 60_000);

  it("rejects an unclear transcript (no draft)", async () => {
    const d = await parseInvoiceTranscript("um okay so yeah", today);
    log("unclear:", JSON.stringify(d));
    expect(d.understood && (d.client_hint || d.total)).toBeFalsy();
  }, 60_000);

  it("runs the Firecrawl jobs in parallel and merges with sources", async () => {
    const client = "https://www.firecrawl.dev/";
    const work = "https://github.com/firecrawl/firecrawl";
    const [intake, check, scope, proof, bad] = await Promise.all([
      scrape("client_intake", client),
      scrape("client_check", client),
      scrape("scope_rate", "https://www.firecrawl.dev/pricing"),
      scrape("proof", work),
      scrape("proof", "https://this-domain-does-not-exist-talktuapay.example/"),
    ]);
    log("intake:", intake.state, JSON.stringify(intake.state !== "failed" ? intake.data : intake.error));
    log("check:", check.state, JSON.stringify(check.state !== "failed" ? check.data : check.error));
    log("scope:", scope.state, JSON.stringify(scope.state !== "failed" ? scope.data : scope.error).slice(0, 300));
    log("proof:", proof.state, JSON.stringify(proof.state !== "failed" ? proof.data : proof.error));
    log("bad link:", bad.state, bad.state === "failed" ? bad.error : "");
    expect(bad.state).toBe("failed");
    for (const [job, o, url] of [["client_intake", intake, client], ["client_check", check, client], ["proof", proof, work]] as const) {
      await inv.recordExtraction(OWNER, id, job, url, o);
    }
    await inv.applyClient(OWNER, id, client, intake.state === "done" ? intake.data : null, check.state === "done" ? check.data : null, "extracted");
    if (proof.state === "done") await inv.applyProof(OWNER, id, work, proof.data, "extracted");
    const detail = await inv.invoiceDetail(OWNER, id);
    log("client:", JSON.stringify(detail.client));
    log("provenance:", JSON.stringify(detail.invoice.provenance));
    expect(detail.extractions.length).toBe(3);
    expect(detail.invoice.work_url).toBe(work);
  }, 180_000);

  it("blocks confirmation when spoken and source totals differ, until a choice", async () => {
    // Source page says $25 for 1 unit; spoken was $20.
    await inv.applyScope(OWNER, id, "https://example.com/job", { line_items: [{ description: "Landing page", quantity: 1, unit_rate: 25 }], rate: null, hours: null, fixed_price: null, currency: "USD", due_terms: null, scope: null }, "extracted", today);
    let d = await inv.invoiceDetail(OWNER, id);
    expect(d.mismatch).toBe(true);
    await inv.editInvoice(OWNER, id, { total_choice: "spoken" });
    d = await inv.invoiceDetail(OWNER, id);
    expect(d.mismatch).toBe(false);
    expect(d.invoice.total_cents).toBe(2000);
    log("after choosing spoken:", d.invoice.total_cents, "cents,", d.line_items.length, "line(s)");
  }, 60_000);

  it("keeps another user out (404)", async () => {
    await ensureProfile(OTHER, []);
    await expect(inv.getInvoice(OTHER, id)).rejects.toThrow(/not found/i);
  });

  it("sends, then confirms a real devnet USDC payment exactly once", async () => {
    // Simulate the payment-link step (the route adds checks around this same update).
    token = `itest${Date.now()}`;
    const sentAt = new Date((TX.blockTime - 60) * 1000).toISOString(); // link created before the tx
    await db().from("invoices").update({ status: "sent", pay_token: token, payment_link: `http://x/pay/${token}`, sent_at: sentAt }).eq("id", id);
    const pub = (await db().rpc("public_invoice", { p_token: token })).data;
    log("public view keys:", Object.keys(pub).join(","));
    expect(pub.total_cents).toBe(2000);
    expect(centsToBase(2000)).toBe(TX.base);

    const r1 = await pay.confirmInvoicePayment(token, TX.sig, "pollar");
    log("first confirm:", JSON.stringify(r1));
    expect(r1.state).toBe("paid");
    const paidAt = (await inv.getInvoice(OWNER, id)).paid_at;
    const r2 = await pay.confirmInvoicePayment(token, TX.sig, "pollar");
    log("second confirm:", JSON.stringify(r2));
    expect(r2.duplicate).toBe(true);
    expect((await inv.getInvoice(OWNER, id)).paid_at).toBe(paidAt);
  }, 60_000);

  it("leaves a wrong-amount invoice unpaid, and refuses a reused or stale transaction", async () => {
    const d = await parseInvoiceTranscript("Invoice Acme for QA, twenty five dollars.", today);
    const row = await inv.createDraft(OWNER, "Invoice Acme for QA, twenty five dollars.", d, today);
    const t2 = `itest2${Date.now()}`;
    await db().from("invoices").update({ status: "sent", pay_token: t2, sent_at: new Date((TX.blockTime - 60) * 1000).toISOString() }).eq("id", row.id);
    await expect(pay.confirmInvoicePayment(t2, TX.sig, "pollar")).resolves.toMatchObject({ duplicate: true }); // same signature already used
    expect((await inv.getInvoice(OWNER, row.id)).status).toBe("sent");

    // Fresh invoice, delete the earlier payment row so the signature is "new" for the amount check.
    await db().from("payments").delete().eq("provider_ref", TX.sig);
    const m = await pay.confirmInvoicePayment(t2, TX.sig, "pollar");
    log("wrong amount:", JSON.stringify(m));
    expect(m.state).toBe("mismatch");
    expect((await inv.getInvoice(OWNER, row.id)).status).toBe("sent");

    const t3 = `itest3${Date.now()}`;
    const row3 = await inv.createDraft(OWNER, "x", { ...d, total: 20 }, today);
    await db().from("invoices").update({ status: "sent", pay_token: t3, sent_at: new Date().toISOString() }).eq("id", row3.id);
    await db().from("payments").delete().eq("provider_ref", TX.sig);
    await expect(pay.confirmInvoicePayment(t3, TX.sig, "pollar")).rejects.toThrow(/older than/);
    log("stale tx: refused");
  }, 90_000);
});
