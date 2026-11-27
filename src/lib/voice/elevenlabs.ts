import "server-only";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { claude } from "@/lib/agent/claude";
import { AGENT_MODEL } from "@/lib/config";
import { numbersPreserved } from "./numbers";

const API = "https://api.elevenlabs.io/v1";

/** Voice is optional: without these keys the browser speaks and listens instead. */
// A premade ElevenLabs voice ("George") that every account can use with eleven_multilingual_v2.
const DEFAULT_VOICE = "JBFqnCBsd6RMkjVDRZzb";
const voiceId = () => process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE;
export const elevenLabsReady = () => !!process.env.ELEVENLABS_API_KEY;
const key = () => {
  const k = process.env.ELEVENLABS_API_KEY;
  if (!k) throw new Error("ELEVENLABS_API_KEY is not set");
  return k;
};

/** Speech to text in any language. Returns the text and detected ISO language code. */
export async function transcribe(audio: Blob): Promise<{ text: string; language: string }> {
  const form = new FormData();
  form.append("model_id", "scribe_v2");
  form.append("file", audio, "speech.webm");
  const res = await fetch(`${API}/speech-to-text`, { method: "POST", headers: { "xi-api-key": key() }, body: form });
  if (!res.ok) {
    const raw = await res.text();
    if (raw.includes("audio_too_short")) return { text: "", language: "en" }; // shown as "didn't hear any words"
    throw new Error(`ElevenLabs speech-to-text failed: ${res.status} ${raw}`);
  }
  const body = (await res.json()) as {
    text?: string;
    language_code?: string;
    transcripts?: { text: string; language_code: string }[];
  };
  const t = body.transcripts?.[0] ?? body;
  // Drop sound tags like "[background noise]" or "(music)": a silent recording is no invoice.
  const text = (t.text ?? "").replace(/\[[^\]]*\]|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  return { text, language: (t.language_code ?? "en").toLowerCase() };
}

/** Multilingual text to speech. Returns an MP3 stream. */
export async function speak(text: string, language: string) {
  const voice = voiceId();
  const res = await fetch(`${API}/text-to-speech/${voice}/stream?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", ...(language.length === 2 ? { language_code: language } : {}) }),
  });
  if (!res.ok || !res.body) throw new Error(`ElevenLabs text-to-speech failed: ${res.status} ${await res.text()}`);
  return res.body;
}

const Translation = z.object({ text: z.string() });

/** Translates a spoken line, keeping every number exactly. Falls back to English. */
export async function localize(english: string, language: string): Promise<{ text: string; language: string }> {
  if (!language || language.startsWith("en")) return { text: english, language: "en" };
  const res = await claude()
    .messages.parse({
    model: AGENT_MODEL,
    max_tokens: 1024,
    system:
      "Translate the trading line into the target language for text-to-speech. Keep every number exactly as written, with the same digits and decimal point. Keep ticker symbols (SOL, BTC, ETH). Natural spoken style, no extra words.",
    messages: [{ role: "user", content: `Target language: ${language}\n\n${english}` }],
    output_config: { format: zodOutputFormat(Translation) },
    })
    .catch(() => null); // no Anthropic key or a failed call: say it in English
  const text = res?.parsed_output?.text;
  if (text && numbersPreserved(english, text)) return { text, language };
  return { text: english, language: "en" };
}
