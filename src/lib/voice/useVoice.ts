"use client";

import { useCallback, useRef, useState } from "react";

const LANG_KEY = "pennypay.language";

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Whether the server has ElevenLabs keys. Asked once per page load. */
let elevenLabs: Promise<boolean> | null = null;
const hasElevenLabs = () =>
  (elevenLabs ??= fetch("/api/voice")
    .then((r) => r.json())
    .then((b) => !!b.elevenlabs)
    .catch(() => false));

/** Browser text-to-speech, used until ElevenLabs is set up. */
function browserSpeak(text: string, language: string) {
  return new Promise<void>((resolve) => {
    if (typeof speechSynthesis === "undefined") return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = language;
    u.onend = u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

/** Remembers the language the user last spoke, and speaks lines back in it. */
export function useVoice(fetcher: Fetcher = fetch) {
  const [language, setLanguageState] = useState(
    () => (typeof window !== "undefined" && (localStorage.getItem(LANG_KEY) || navigator.language.slice(0, 2))) || "en",
  );
  const [speaking, setSpeaking] = useState(false);
  const [lastSpoken, setLastSpoken] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const setLanguage = useCallback((l: string) => {
    setLanguageState(l);
    localStorage.setItem(LANG_KEY, l);
  }, []);

  /**
   * Reads back a saved invoice or product. The server builds the line from the
   * record, so the spoken numbers are the ones on screen. Resolves when playback ends.
   */
  const readBack = useCallback(
    async (target: { kind: "invoice" | "product"; id: string }) => {
      audioRef.current?.pause();
      setSpeaking(true);
      try {
        const res = await fetcher("/api/readback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...target, language }),
        });
        if (!res.ok || res.headers.get("Content-Type")?.includes("application/json")) {
          const body = await res.json();
          if (!res.ok) throw new Error(body.error || "Read-back failed.");
          // No ElevenLabs: show the line and let the browser read it.
          setLastSpoken(body.text);
          await browserSpeak(body.text, body.language);
          return;
        }
        setLastSpoken(decodeURIComponent(res.headers.get("X-Readback-Text") ?? ""));
        const url = URL.createObjectURL(await res.blob());
        const audio = new Audio(url);
        audioRef.current = audio;
        await new Promise<void>((resolve) => {
          audio.onended = audio.onerror = () => resolve();
          audio.play().catch(() => resolve()); // autoplay blocked: the text is still on screen
        });
        URL.revokeObjectURL(url);
      } finally {
        setSpeaking(false);
      }
    },
    [language, fetcher],
  );

  const stopSpeaking = useCallback(() => {
    audioRef.current?.pause();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  return { language, setLanguage, readBack, stopSpeaking, speaking, lastSpoken };
}

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};

function browserRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, new () => Recognition>;
  const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return R ? new R() : null;
}

/**
 * Push-to-talk. ElevenLabs transcribes and detects the language when it's set up;
 * otherwise the browser's own speech recognition listens in the user's language.
 */
export function useRecorder(onText: (text: string, language: string) => void, fetcher: Fetcher = fetch) {
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0); // 0..1 mic loudness, drives the voice orb
  const stopRef = useRef<(() => void) | null>(null);

  const startBrowser = useCallback(() => {
    const r = browserRecognition();
    if (!r) return setError("Voice needs ElevenLabs or a browser with speech recognition (Chrome, Edge, Safari). Type instead.");
    const language = localStorage.getItem(LANG_KEY) || navigator.language;
    let text = "";
    r.lang = language;
    r.interimResults = false;
    r.continuous = true;
    r.onresult = (e) => {
      text = Array.from(e.results, (res) => res[0].transcript).join(" ");
    };
    r.onerror = (e) => e.error !== "no-speech" && e.error !== "aborted" && setError(`Microphone: ${e.error}`);
    r.onend = () => {
      setRecording(false);
      if (text.trim()) onText(text.trim(), language.slice(0, 2));
    };
    r.start();
    stopRef.current = () => r.stop();
    setRecording(true);
  }, [onText]);

  const start = useCallback(async () => {
    setError(null);
    if (!(await hasElevenLabs())) return startBrowser();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const stopMeter = meter(stream, setLevel);
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream);
      const began = Date.now();
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        stopMeter();
        setLevel(0);
        // A quick tap-tap records almost nothing; don't send it, just say what to do.
        if (Date.now() - began < 1200) {
          setError("That was too short. Tap the orb, say the whole invoice, then tap again to stop.");
          return;
        }
        setBusy(true);
        try {
          const form = new FormData();
          form.append("audio", new Blob(chunks, { type: r.mimeType || "audio/webm" }));
          const res = await fetcher("/api/transcribe", { method: "POST", body: form });
          const body = await res.json();
          if (!res.ok) throw new Error(body.error);
          if (body.text) onText(body.text, body.language);
          else setError("I didn't hear any words. Check that your mic is on, then tap and speak, or type it below.");
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      };
      stopRef.current = () => r.stop();
      r.start();
      setRecording(true);
    } catch {
      setError("Microphone not available.");
    }
  }, [onText, fetcher, startBrowser]);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setRecording(false);
  }, []);

  return { recording, busy, error, level, start, stop };
}

/** Live loudness from the microphone via an AnalyserNode. Returns a stop function. */
function meter(stream: MediaStream, onLevel: (n: number) => void) {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return () => {};
  const ctx = new Ctx();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  let raf = 0;
  const tick = () => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
    raf = requestAnimationFrame(tick);
  };
  tick();
  return () => {
    cancelAnimationFrame(raf);
    ctx.close().catch(() => {});
  };
}
