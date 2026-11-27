import { connection } from "next/server";
import { elevenLabsReady } from "@/lib/voice/elevenlabs";

/** Tells the browser whether ElevenLabs is set up, so it can fall back to its own speech. */
export async function GET() {
  await connection(); // read the env per request, not once at build time
  return Response.json({ elevenlabs: elevenLabsReady() });
}
