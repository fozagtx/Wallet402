import { extractFromText } from "@/lib/agent/tasks";
import { isEmpty } from "@/lib/firecrawl";
import { fail, Invalid } from "@/lib/http";
import { applyClient, applyProof, applyScope, getInvoice, recordExtraction, type JobName } from "@/lib/invoices";
import { owner, today } from "@/lib/session";

export const maxDuration = 60;

/** Paste fallback for a login-only page: the pasted text fills the same schema a scrape would. */
export async function POST(req: Request) {
  try {
    const { userId } = await owner(req);
    const body = await req.json();
    const job = body.job as JobName;
    if (!["client", "scope_rate", "proof"].includes(job)) throw new Invalid("Unknown job.");
    const text = String(body.text ?? "").trim();
    if (text.length < 20) throw new Invalid("Paste more of the page's text.");
    const inv = await getInvoice(userId, String(body.invoice_id));
    if (inv.status !== "draft") throw new Invalid("Only a draft can be filled.");

    const kind = job === "client" ? "client_intake" : job;
    const data = await extractFromText(kind, text);
    const empty = isEmpty(data);
    await recordExtraction(userId, inv.id, kind, null, { state: empty ? "empty" : "done", raw: text, data });
    if (empty) return Response.json({ job, state: "empty", filled: [] });
    const filled =
      job === "client"
        ? await applyClient(userId, inv.id, null, data as never, null, "pasted")
        : job === "scope_rate"
          ? await applyScope(userId, inv.id, null, data as never, "pasted", today())
          : await applyProof(userId, inv.id, null, data as never, "pasted");
    return Response.json({ job, state: "done", filled });
  } catch (e) {
    return fail(e);
  }
}
