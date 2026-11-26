import "server-only";
import { unstable_rethrow } from "next/navigation";
import { Unauthorized } from "@/lib/pollar/server";
import { NotConfigured, NotFound } from "@/lib/db/server";

export class Invalid extends Error {
  constructor(message: string, readonly code = "invalid", readonly status = 422) {
    super(message);
  }
}

export function fail(e: unknown) {
  unstable_rethrow(e); // let Next handle its own control-flow errors
  if (e instanceof Unauthorized) return Response.json({ error: e.message, code: "unauthorized" }, { status: 401 });
  if (e instanceof NotFound) return Response.json({ error: e.message, code: "not_found" }, { status: 404 });
  if (e instanceof NotConfigured) return Response.json({ error: e.message, code: "not_configured" }, { status: 503 });
  if (e instanceof Invalid) return Response.json({ error: e.message, code: e.code }, { status: e.status });
  const message = e instanceof Error ? e.message : String(e);
  console.error("[api]", message);
  return Response.json({ error: message }, { status: 400 });
}

export function httpUrl(v: unknown, name: string): string {
  try {
    const u = new URL(String(v).trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    throw new Invalid(`${name} isn't a valid web link. It should start with https://`, "bad_url");
  }
}
