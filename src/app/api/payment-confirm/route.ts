import { fail, Invalid } from "@/lib/http";
import { confirmInvoicePayment } from "@/lib/payments";

/** The payer's browser posts the signature Pollar returned. The chain is the source of truth. */
export async function POST(req: Request) {
  try {
    const { token, signature } = await req.json();
    if (!token || !signature) throw new Invalid("Missing payment link or transaction signature.");
    return Response.json(await confirmInvoicePayment(String(token), String(signature).trim(), "pollar"));
  } catch (e) {
    return fail(e);
  }
}
