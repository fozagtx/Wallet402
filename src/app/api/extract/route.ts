import { scrape } from "@/lib/firecrawl";
import { fail, httpUrl, Invalid } from "@/lib/http";
import { applyClient, applyProof, applyScope, getInvoice, recordExtraction, type JobName } from "@/lib/invoices";
import { owner, today } from "@/lib/session";

export const maxDuration = 60;

/**
 * Runs one named Firecrawl job for an invoice. The browser fires the three jobs in
 * parallel so each shows its own state, and one failure never blocks the others.
 * - client: client intake + client check on the client or job link
 * - scope_rate: agreed scope and rate on the same link
 * - proof: proof of delivery on the delivered work link
 */
export async function POST(req: Request) {
  try {
    const { userId } = await owner(req);
    const body = await req.json();
    const job = body.job as JobName;
    if (!["client", "scope_rate", "proof"].includes(job)) throw new Invalid("Unknown job.");
    const url = httpUrl(body.url, job === "proof" ? "The delivered work link" : "The client or job link");
    const inv = await getInvoice(userId, String(body.invoice_id));
    if (inv.status !== "draft") throw new Invalid("Only a draft can be filled.");

    if (job === "client") {
      const [intake, check] = await Promise.all([scrape("client_intake", url), scrape("client_check", url)]);
      await recordExtraction(userId, inv.id, "client_intake", url, intake);
      await recordExtraction(userId, inv.id, "client_check", url, check);
      if (intake.state === "failed") return Response.json({ job, state: "failed", error: intake.error, filled: [] });
      const filled = await applyClient(userId, inv.id, url, intake.state === "done" ? intake.data : null, check.state === "done" ? check.data : null, "extracted");
      return Response.json({ job, state: intake.state, filled });
    }

    const out = job === "scope_rate" ? await scrape("scope_rate", url) : await scrape("proof", url);
    await recordExtraction(userId, inv.id, job, url, out);
    if (out.state === "failed") return Response.json({ job, state: "failed", error: out.error, filled: [] });
    if (out.state === "empty") {
      // The page was read but held no usable facts. For proof, the link itself is still the proof.
      const filled = job === "proof" ? await applyProof(userId, inv.id, url, { title: out.title, date: null, description: null }, "extracted") : [];
      return Response.json({ job, state: "empty", filled });
    }
    const filled =
      job === "scope_rate"
        ? await applyScope(userId, inv.id, url, out.data as never, "extracted", today())
        : await applyProof(userId, inv.id, url, out.data as never, "extracted");
    return Response.json({ job, state: "done", filled });
  } catch (e) {
    return fail(e);
  }
}
