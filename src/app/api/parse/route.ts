import { parseInvoiceTranscript } from "@/lib/agent/tasks";
import { fail, Invalid } from "@/lib/http";
import { createDraft } from "@/lib/invoices";
import { owner, today } from "@/lib/session";

/** Transcript → draft invoice. An empty or unclear transcript creates nothing. */
export async function POST(req: Request) {
  try {
    const { userId } = await owner(req);
    const { transcript } = await req.json();
    const text = String(transcript ?? "").trim();
    if (text.length < 4) throw new Invalid("I didn't catch an invoice. Record again or type the details.", "unclear");
    if (text.length > 4000) throw new Invalid("That's too long for one invoice.");
    const draft = await parseInvoiceTranscript(text, today());
    if (!draft.understood || (!draft.client_hint && !draft.work && draft.total === null && draft.quantity === null)) {
      throw new Invalid("I couldn't find an invoice in that. Say who it's for, the work and the amount, or type it.", "unclear");
    }
    const invoice = await createDraft(userId, text, draft, today());
    return Response.json({ invoice, draft });
  } catch (e) {
    return fail(e);
  }
}
