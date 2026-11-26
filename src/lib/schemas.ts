import { z } from "zod";

// One fixed schema per Firecrawl job (PRD section 5). The same schemas are used
// for the paste fallback, so a pasted contract fills exactly the same fields.
// Every field is nullable: a missing fact stays null, it is never guessed.

const n = <T extends z.ZodTypeAny>(t: T) => t.nullable();

export const ClientIntake = z.object({
  legal_name: n(z.string()).describe("Legal or registered company name, exactly as written on the page"),
  email: n(z.string()).describe("Contact or billing email address shown on the page"),
  address: n(z.string()).describe("Billing or office postal address shown on the page"),
  domain: n(z.string()).describe("Website domain, e.g. acme.com"),
});

export const ScopeRate = z.object({
  line_items: z
    .array(
      z.object({
        description: z.string(),
        quantity: n(z.number()).describe("Hours or units; 1 for a fixed price"),
        unit_rate: n(z.number()).describe("Rate per hour or unit, in the page's currency"),
      }),
    )
    .describe("Work items with the agreed rate. Empty if the page states none"),
  rate: n(z.number()).describe("Agreed hourly rate if stated"),
  hours: n(z.number()).describe("Agreed or estimated hours if stated"),
  fixed_price: n(z.number()).describe("Fixed total price if stated"),
  currency: n(z.string()).describe("Currency code stated on the page, e.g. USD"),
  due_terms: n(z.string()).describe("Payment terms if stated, e.g. Net 7"),
  scope: n(z.string()).describe("One-sentence scope of work"),
});

export const Proof = z.object({
  title: n(z.string()).describe("Title of the delivered work page"),
  date: n(z.string()).describe("Publish, release or last-updated date found on the page, ISO if possible"),
  description: n(z.string()).describe("One-sentence description of what the page shows"),
});

export const ClientCheck = z.object({
  public_presence: z.boolean().describe("The page looks like a real, operating business or person"),
  business_description: n(z.string()),
  contact_path: n(z.string()).describe("How to contact them: form, email, phone. Null if none"),
});

export const PastWork = z.object({
  title: n(z.string()),
  what_was_built: n(z.string()).describe("What the author made or did, in their own terms"),
  techniques: z.array(z.string()).describe("Methods, tools, steps the author used, as stated on the page"),
  outcomes: z.array(z.string()).describe("Results the page states, with numbers if given"),
});

export const JOBS = {
  client_intake: { schema: ClientIntake, prompt: "Extract the client's billing details." },
  scope_rate: { schema: ScopeRate, prompt: "Extract the agreed scope, rate, hours or fixed price for this job." },
  proof: { schema: Proof, prompt: "Describe the delivered work on this page." },
  client_check: { schema: ClientCheck, prompt: "Does this look like an operating business? How can they be contacted?" },
  past_work: { schema: PastWork, prompt: "Summarise the work the author did, the techniques used and the outcomes." },
} as const;
export type JobType = keyof typeof JOBS;
export type JobResult<J extends JobType> = z.infer<(typeof JOBS)[J]["schema"]>;

// ─── Transcript parsing ──────────────────────────────────────────────────────

export const InvoiceDraft = z.object({
  understood: z.boolean().describe("False if the transcript is empty, unclear, or not about an invoice"),
  client_hint: n(z.string()).describe("Client name as spoken"),
  work: n(z.string()).describe("Short work title as spoken, e.g. 'Landing page'"),
  quantity: n(z.number()).describe("Hours or units if spoken"),
  unit_rate: n(z.number()).describe("Rate per hour or unit in dollars, if spoken"),
  total: n(z.number()).describe("Total in dollars if spoken, or quantity x rate if both spoken"),
  due_in_days: n(z.number()).describe("Days until due if spoken, e.g. 'due in seven days' = 7"),
  due_date: n(z.string()).describe("ISO date if an explicit date was spoken"),
});
export type InvoiceDraft = z.infer<typeof InvoiceDraft>;

export const ProductBrief = z.object({
  understood: z.boolean().describe("False if the transcript doesn't describe a product to make"),
  skill: n(z.string()).describe("The skill to package, as spoken"),
  format: z.enum(["guide", "checklist", "template", "prompt-pack"]).nullable(),
  audience: n(z.string()).describe("Who it is for, if spoken"),
  price: n(z.number()).describe("Price in dollars if spoken"),
});
export type ProductBrief = z.infer<typeof ProductBrief>;

export const BuiltProduct = z.object({
  title: z.string(),
  summary: z.string().describe("One sentence a buyer reads first"),
  sections: z.array(
    z.object({
      heading: z.string(),
      body_md: z.string().describe("Markdown. Only facts and methods present in the sources"),
      sources: z.array(z.string()).describe("Source URLs this section draws from; at least one"),
    }),
  ),
  warnings: z.array(z.string()).describe("Where the material was too thin to write a section well"),
});
export type BuiltProduct = z.infer<typeof BuiltProduct>;
