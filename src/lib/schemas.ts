import { z } from "zod";

// The Firecrawl schema for reading past work, plus the spoken brief and the built product.
// Every field is nullable: a missing fact stays null, it is never guessed.

const n = <T extends z.ZodTypeAny>(t: T) => t.nullable();





export const PastWork = z.object({
  title: n(z.string()),
  what_was_built: n(z.string()).describe("What the author made or did, in their own terms"),
  techniques: z.array(z.string()).describe("Methods, tools, steps the author used, as stated on the page"),
  outcomes: z.array(z.string()).describe("Results the page states, with numbers if given"),
});

export const JOBS = {
  past_work: { schema: PastWork, prompt: "Summarise the work the author did, the techniques used and the outcomes." },
} as const;
export type JobType = keyof typeof JOBS;
export type JobResult<J extends JobType> = z.infer<(typeof JOBS)[J]["schema"]>;

// ─── Transcript parsing ──────────────────────────────────────────────────────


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
