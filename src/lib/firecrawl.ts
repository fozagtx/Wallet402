import "server-only";
import { z } from "zod";
import { JOBS, type JobType } from "@/lib/schemas";

// Firecrawl v2 scrape with a JSON schema: one call returns the page's markdown
// (kept for audit) and the structured fields. https://docs.firecrawl.dev
const API = "https://api.firecrawl.dev/v2/scrape";

export type JobOutcome<T = unknown> =
  | { state: "done"; url: string; data: T; raw: string; title: string | null }
  | { state: "empty"; url: string; data: T | null; raw: string; title: string | null }
  | { state: "failed"; url: string; error: string };

/** True when every field of an extraction came back null or empty. */
export function isEmpty(v: unknown): boolean {
  if (v === null || v === undefined || v === "" || v === false) return true;
  if (Array.isArray(v)) return v.every(isEmpty);
  if (typeof v === "object") return Object.values(v as object).every(isEmpty);
  return false;
}

export async function scrape<J extends JobType>(job: J, url: string, timeoutMs = 45_000): Promise<JobOutcome<z.infer<(typeof JOBS)[J]["schema"]>>> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return { state: "failed", url, error: "Firecrawl isn't set up (FIRECRAWL_API_KEY)." };
  const { schema, prompt } = JOBS[job];
  const ctrl = AbortSignal.timeout(timeoutMs + 5_000);
  try {
    const res = await fetch(API, {
      method: "POST",
      signal: ctrl,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        onlyMainContent: true,
        timeout: timeoutMs,
        formats: ["markdown", { type: "json", schema: z.toJSONSchema(schema), prompt }],
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      error?: string;
      data?: { markdown?: string; json?: unknown; metadata?: { title?: string; statusCode?: number; error?: string } };
    };
    if (!res.ok || !body.success || !body.data) {
      return { state: "failed", url, error: body.error || `Firecrawl returned ${res.status}` };
    }
    const status = body.data.metadata?.statusCode;
    if (status && status >= 400) {
      return { state: "failed", url, error: status === 401 || status === 403 ? "This page needs a login, so it can't be read. Paste its text instead." : `The page returned ${status}.` };
    }
    const raw = body.data.markdown ?? "";
    const parsed = schema.safeParse(body.data.json);
    const title = body.data.metadata?.title ?? null;
    if (!parsed.success || isEmpty(parsed.data)) return { state: "empty", url, data: (parsed.success ? parsed.data : null) as never, raw, title };
    return { state: "done", url, data: parsed.data as never, raw, title };
  } catch (e) {
    const timedOut = (e as Error).name === "TimeoutError";
    return { state: "failed", url, error: timedOut ? "Timed out reading the page." : (e as Error).message };
  }
}
