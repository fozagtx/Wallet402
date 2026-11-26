import "server-only";
import { db, must, NotFound } from "@/lib/db/server";
import { Invalid } from "@/lib/http";
import { itemsTotal, totalsMismatch, type LineItem } from "@/lib/money";
import { dueDate, fillEmpty, sourceItems, spokenItems, spokenTotal } from "@/lib/merge";
import type { InvoiceDraft, JobResult } from "@/lib/schemas";

export type Origin = "spoken" | "extracted" | "edited" | "pasted";
export type Provenance = Record<string, { source_url: string | null; origin: Origin }>;

export type InvoiceRow = {
  id: string;
  owner_id: string;
  client_id: string | null;
  number: string;
  status: "draft" | "sent" | "paid" | "cancelled";
  currency: string;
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
  provenance: Provenance;
  pay_token: string | null;
  payment_link: string | null;
  tx_ref: string | null;
  sent_at: string | null;
  paid_at: string | null;
  created_at: string;
};
export type ClientRow = {
  id: string;
  legal_name: string | null;
  email: string | null;
  address: string | null;
  domain: string | null;
  presence_flag: "found" | "missing" | "unknown";
  source_url: string | null;
};

/** One of the freelancer's own invoices, or 404. Another user's id is indistinguishable from a missing one. */
export async function getInvoice(owner: string, id: string): Promise<InvoiceRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFound("Invoice not found.");
  const res = await db().from("invoices").select("*").eq("id", id).eq("owner_id", owner).maybeSingle();
  return must(res, "Invoice") as InvoiceRow;
}

export async function invoiceDetail(owner: string, id: string) {
  const invoice = await getInvoice(owner, id);
  const [client, items, extractions, payments] = await Promise.all([
    invoice.client_id ? db().from("clients").select("*").eq("id", invoice.client_id).eq("owner_id", owner).maybeSingle() : Promise.resolve({ data: null }),
    db().from("line_items").select("*").eq("invoice_id", id).order("position"),
    db().from("extractions").select("id, job_type, source_url, state, error, structured_json, created_at").eq("invoice_id", id).eq("owner_id", owner).order("created_at"),
    db().from("payments").select("provider, provider_ref, amount_base, payer, state, confirmed_at").eq("invoice_id", id).order("confirmed_at"),
  ]);
  return {
    invoice,
    client: (client.data as ClientRow | null) ?? null,
    line_items: items.data ?? [],
    extractions: extractions.data ?? [],
    payments: payments.data ?? [],
    mismatch: needsChoice(invoice),
  };
}

export const needsChoice = (i: Pick<InvoiceRow, "spoken_total_cents" | "source_total_cents" | "total_choice">) =>
  totalsMismatch(i.spoken_total_cents, i.source_total_cents) && !i.total_choice;

async function nextNumber(owner: string) {
  const { count } = await db().from("invoices").select("id", { count: "exact", head: true }).eq("owner_id", owner);
  return `INV-${String((count ?? 0) + 1).padStart(4, "0")}`;
}

async function replaceItems(invoiceId: string, items: LineItem[]) {
  const del = await db().from("line_items").delete().eq("invoice_id", invoiceId);
  if (del.error) throw new Error(del.error.message);
  if (items.length) {
    const ins = await db()
      .from("line_items")
      .insert(items.map((l, i) => ({ invoice_id: invoiceId, position: i, description: l.description, quantity: l.quantity, unit_rate_cents: l.unit_rate_cents, source_url: l.source_url ?? null })));
    if (ins.error) throw new Error(ins.error.message);
  }
  return itemsTotal(items);
}

const mergeProvenance = async (owner: string, id: string, patch: Provenance) => {
  if (!Object.keys(patch).length) return;
  const r = await db().rpc("merge_provenance", { p_invoice: id, p_owner: owner, p_patch: patch });
  if (r.error) throw new Error(r.error.message);
};

/** A draft from the spoken transcript. Nothing spoken is left as a guess: missing stays null. */
export async function createDraft(owner: string, transcript: string, d: InvoiceDraft, today: string) {
  const spoken = spokenTotal(d);
  const due = dueDate(d, today);
  const provenance: Provenance = {};
  for (const [k, v] of [["client_hint", d.client_hint], ["work_title", d.work], ["total", spoken], ["due_date", due]] as const) {
    if (v !== null && v !== undefined) provenance[k] = { source_url: null, origin: "spoken" };
  }
  let lastError: string | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ins = await db()
      .from("invoices")
      .insert({
        owner_id: owner,
        number: await nextNumber(owner),
        voice_transcript: transcript,
        client_hint: d.client_hint,
        work_title: d.work,
        spoken_total_cents: spoken,
        total_cents: spoken ?? 0,
        due_date: due,
        provenance,
      })
      .select("*")
      .single();
    if (ins.error?.code === "23505") {
      lastError = ins.error.message;
      continue; // two drafts raced for the same number
    }
    const inv = must(ins) as InvoiceRow;
    await replaceItems(inv.id, spokenItems(d));
    return inv;
  }
  throw new Error(lastError ?? "Couldn't create the invoice.");
}

export type JobName = "client" | "scope_rate" | "proof";

/** Writes the audit row for one Firecrawl (or pasted) result. */
export async function recordExtraction(
  owner: string,
  invoiceId: string,
  job: "client_intake" | "client_check" | "scope_rate" | "proof",
  url: string | null,
  outcome: { state: "done" | "empty" | "failed"; raw?: string; data?: unknown; error?: string },
) {
  const r = await db().from("extractions").insert({
    owner_id: owner,
    invoice_id: invoiceId,
    job_type: job,
    source_url: url,
    raw_text: outcome.raw ?? null,
    structured_json: outcome.data ?? null,
    state: outcome.state,
    error: outcome.error ?? null,
  });
  if (r.error) throw new Error(r.error.message);
}

async function ensureClient(owner: string, inv: InvoiceRow) {
  if (inv.client_id) {
    const c = await db().from("clients").select("*").eq("id", inv.client_id).eq("owner_id", owner).single();
    return must(c) as ClientRow;
  }
  const c = must(await db().from("clients").insert({ owner_id: owner }).select("*").single()) as ClientRow;
  const u = await db().from("invoices").update({ client_id: c.id }).eq("id", inv.id).eq("owner_id", owner);
  if (u.error) throw new Error(u.error.message);
  return c;
}

/** Merge step: extracted facts fill empty fields only. Returns the field names it filled. */
export async function applyClient(
  owner: string,
  id: string,
  url: string | null,
  intake: JobResult<"client_intake"> | null,
  check: JobResult<"client_check"> | null,
  origin: Origin,
) {
  const inv = await getInvoice(owner, id);
  const client = await ensureClient(owner, inv);
  const patch: Partial<ClientRow> = {};
  let filled: string[] = [];
  if (intake) {
    const r = fillEmpty(client, intake);
    Object.assign(patch, r.patch);
    filled = r.filled as string[];
    if (!client.source_url && url) patch.source_url = url;
  }
  if (check) patch.presence_flag = check.public_presence ? "found" : "missing";
  if (Object.keys(patch).length) {
    const u = await db().from("clients").update(patch).eq("id", client.id).eq("owner_id", owner);
    if (u.error) throw new Error(u.error.message);
  }
  await mergeProvenance(owner, id, Object.fromEntries(filled.map((f) => [`client.${f}`, { source_url: url, origin }])));
  return filled;
}

export async function applyScope(owner: string, id: string, url: string | null, s: JobResult<"scope_rate">, origin: Origin, today: string) {
  const inv = await getInvoice(owner, id);
  if (inv.status !== "draft") throw new Invalid("Only a draft can be changed.");
  const items = sourceItems(s, url, inv.work_title ?? "Work delivered");
  const filled: string[] = [];
  const patch: Partial<InvoiceRow> = {};
  if (items.length) {
    patch.source_total_cents = itemsTotal(items);
    filled.push("line_items", "source_total");
    if (inv.total_choice !== "spoken") patch.total_cents = await replaceItems(id, items);
  }
  if (!inv.due_date) {
    const due = dueDate({ due_date: null, due_in_days: null }, today, s.due_terms);
    if (due) {
      patch.due_date = due;
      filled.push("due_date");
    }
  }
  if (Object.keys(patch).length) {
    const u = await db().from("invoices").update(patch).eq("id", id).eq("owner_id", owner);
    if (u.error) throw new Error(u.error.message);
  }
  await mergeProvenance(owner, id, Object.fromEntries(filled.map((f) => [f, { source_url: url, origin }])));
  return filled;
}

export async function applyProof(owner: string, id: string, url: string | null, p: JobResult<"proof">, origin: Origin) {
  const inv = await getInvoice(owner, id);
  const { patch, filled } = fillEmpty(
    { work_title: inv.work_title, work_date: inv.work_date, work_description: inv.work_description } as Record<string, string | null>,
    { work_title: p.title, work_date: p.date, work_description: p.description },
  );
  const update: Record<string, unknown> = { ...patch };
  if (url) update.work_url = url;
  // The spoken work title stays; the page title only fills a blank one.
  const u = await db().from("invoices").update(update).eq("id", id).eq("owner_id", owner);
  if (u.error) throw new Error(u.error.message);
  const keys = [...(filled as string[]), ...(url ? ["work_url"] : [])];
  await mergeProvenance(owner, id, Object.fromEntries(keys.map((f) => [f, { source_url: url, origin }])));
  return keys;
}

const CLIENT_FIELDS = ["legal_name", "email", "address"] as const;
const INVOICE_FIELDS = ["work_title", "work_url", "due_date"] as const;

export type InvoicePatch = {
  client?: Partial<Record<(typeof CLIENT_FIELDS)[number], string | null>>;
  invoice?: Partial<Record<(typeof INVOICE_FIELDS)[number], string | null>>;
  line_items?: LineItem[];
  total_choice?: "spoken" | "source";
  status?: "cancelled";
};

/** Edits a draft. Every change is logged with the old value and its source, which is never dropped. */
export async function editInvoice(owner: string, id: string, p: InvoicePatch) {
  const inv = await getInvoice(owner, id);
  if (p.status === "cancelled") {
    if (inv.status === "paid") throw new Invalid("A paid invoice can't be cancelled.");
    const u = await db().from("invoices").update({ status: "cancelled" }).eq("id", id).eq("owner_id", owner);
    if (u.error) throw new Error(u.error.message);
    return;
  }
  if (inv.status !== "draft") throw new Invalid("Only a draft can be edited. This invoice was already sent.");
  const edits: { field: string; old_value: string | null; new_value: string | null; source_url: string | null }[] = [];
  const prov: Provenance = {};
  const note = (field: string, oldV: unknown, newV: unknown) => {
    if (String(oldV ?? "") === String(newV ?? "")) return false;
    const src = inv.provenance[field]?.source_url ?? null;
    edits.push({ field, old_value: oldV === null || oldV === undefined ? null : String(oldV), new_value: newV === null || newV === undefined ? null : String(newV), source_url: src });
    prov[field] = { source_url: src, origin: "edited" };
    return true;
  };

  if (p.client) {
    const client = await ensureClient(owner, inv);
    const patch: Record<string, string | null> = {};
    for (const f of CLIENT_FIELDS) {
      if (f in p.client && note(`client.${f}`, client[f], p.client[f])) patch[f] = p.client[f]?.trim() || null;
    }
    if (Object.keys(patch).length) {
      const u = await db().from("clients").update(patch).eq("id", client.id).eq("owner_id", owner);
      if (u.error) throw new Error(u.error.message);
    }
  }

  const patch: Record<string, unknown> = {};
  if (p.invoice) {
    for (const f of INVOICE_FIELDS) {
      if (!(f in p.invoice)) continue;
      let v = p.invoice[f]?.trim() || null;
      if (f === "due_date" && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Invalid("Due date must be a date.");
      if (f === "work_url" && v) {
        try {
          v = new URL(v).toString();
        } catch {
          throw new Invalid("The delivered work link isn't a valid URL.");
        }
      }
      if (note(f, inv[f], v)) patch[f] = v;
    }
  }

  if (p.total_choice) {
    patch.total_choice = p.total_choice;
    edits.push({ field: "total_choice", old_value: inv.total_choice, new_value: p.total_choice, source_url: inv.provenance.line_items?.source_url ?? null });
    if (p.total_choice === "spoken" && inv.spoken_total_cents !== null) {
      patch.total_cents = await replaceItems(id, [{ description: inv.work_title || "Work delivered", quantity: 1, unit_rate_cents: inv.spoken_total_cents }]);
    }
    if (p.total_choice === "source") {
      const ex = await db().from("extractions").select("structured_json, source_url").eq("invoice_id", id).eq("job_type", "scope_rate").eq("state", "done").order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!ex.data) throw new Invalid("There's no source total to choose.");
      patch.total_cents = await replaceItems(id, sourceItems(ex.data.structured_json as JobResult<"scope_rate">, ex.data.source_url, inv.work_title ?? "Work delivered"));
    }
  }

  if (p.line_items) {
    const items = p.line_items.map((l) => {
      const q = Number(l.quantity);
      const r = Math.round(Number(l.unit_rate_cents));
      if (!String(l.description ?? "").trim()) throw new Invalid("Every line item needs a description.");
      if (!(q > 0) || !(r >= 0)) throw new Invalid("Quantity must be above 0 and the rate can't be negative.");
      return { description: String(l.description).trim(), quantity: Math.round(q * 100) / 100, unit_rate_cents: r, source_url: l.source_url ?? null };
    });
    const total = itemsTotal(items);
    note("total", inv.total_cents, total);
    patch.total_cents = await replaceItems(id, items);
  }

  if (Object.keys(patch).length) {
    const u = await db().from("invoices").update(patch).eq("id", id).eq("owner_id", owner);
    if (u.error) throw new Error(u.error.message);
  }
  if (edits.length) {
    const r = await db().from("field_edits").insert(edits.map((e) => ({ ...e, owner_id: owner, invoice_id: id })));
    if (r.error) throw new Error(r.error.message);
  }
  await mergeProvenance(owner, id, prov);
}
