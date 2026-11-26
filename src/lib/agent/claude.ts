import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Models run through OpenServ's SERV Reasoning API (docs.openserv.ai/serv-reasoning).
// SERV speaks the Anthropic Messages format, so the Anthropic SDK just points at it.
const SERV_BASE_URL = "https://inference-api.openserv.ai"; // the SDK appends /v1/messages

let client: Anthropic | null = null;
export function claude() {
  const key = process.env.SERV_API_KEY;
  if (!key) throw new Error("SERV_API_KEY is not set");
  client ??= new Anthropic({ baseURL: SERV_BASE_URL, authToken: key, apiKey: null });
  return client;
}
