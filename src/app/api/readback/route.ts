import { db, must } from "@/lib/db/server";
import { fail, Invalid } from "@/lib/http";
import { productScript } from "@/lib/readback";
import { owner } from "@/lib/session";
import { elevenLabsReady, localize, speak } from "@/lib/voice/elevenlabs";

/** Reads back the saved product (never free text), in the user's language. */
export async function POST(req: Request) {
  try {
    const { userId } = await owner(req);
    const { kind, id, language } = await req.json();
    let english: string;
    if (kind === "product") {
      const p = must(await db().from("products").select("title, format, price_cents, sections, summary").eq("id", String(id)).eq("owner_id", userId).maybeSingle(), "Product") as {
        title: string; format: string; price_cents: number; sections: unknown[]; summary: string | null;
      };
      english = productScript({ ...p, sections: p.sections.length });
    } else throw new Invalid("Nothing to read back.");

    const line = await localize(english, String(language ?? "en"));
    if (!elevenLabsReady()) return Response.json({ audio: false, ...line, english });
    // If ElevenLabs refuses (e.g. the key lacks text_to_speech), the browser reads the same line.
    const audio = await speak(line.text, line.language).catch((e) => {
      console.error("[readback] ElevenLabs text-to-speech failed, falling back to browser speech:", (e as Error).message.slice(0, 160));
      return null;
    });
    if (!audio) return Response.json({ audio: false, ...line, english });
    return new Response(audio, {
      headers: { "Content-Type": "audio/mpeg", "X-Readback-Language": line.language, "X-Readback-Text": encodeURIComponent(line.text) },
    });
  } catch (e) {
    return fail(e);
  }
}
