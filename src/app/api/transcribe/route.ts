import { elevenLabsReady, transcribe } from "@/lib/voice/elevenlabs";
import { fail } from "@/lib/http";
import { requireSession } from "@/lib/pollar/server";

export async function POST(req: Request) {
  try {
    await requireSession(req);
    if (!elevenLabsReady()) return Response.json({ error: "ElevenLabs isn't set up.", code: "voice_off" }, { status: 503 });
    const audio = (await req.formData()).get("audio");
    if (!(audio instanceof Blob) || audio.size === 0) throw new Error("No audio received.");
    if (audio.size > 10 * 1024 * 1024) throw new Error("Recording too long.");
    return Response.json(await transcribe(audio));
  } catch (e) {
    return fail(e);
  }
}
