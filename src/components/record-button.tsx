"use client";

import { useRecorder, type Fetcher } from "@/lib/voice/useVoice";
import { VoiceOrb } from "./voice-orb";

/** Tap to talk, tap again to stop. Stays in view while the transcript scrolls. */
export function RecordButton({ onText, fetcher, label = "Tap and speak", size = 112 }: { onText: (text: string, language: string) => void; fetcher?: Fetcher; label?: string; size?: number }) {
  const { recording, busy, error, level, start, stop } = useRecorder(onText, fetcher);
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={recording ? stop : start}
        disabled={busy}
        aria-pressed={recording}
        aria-label={recording ? "Stop recording" : "Start recording"}
        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
      >
        <VoiceOrb level={level} active={recording} thinking={busy} size={size} />
      </button>
      <span className="min-h-5 text-sm text-muted">{busy ? "Transcribing…" : recording ? "Listening. Tap to stop." : label}</span>
      {error ? <span className="max-w-xs text-center text-xs text-alert">{error}</span> : null}
    </div>
  );
}
