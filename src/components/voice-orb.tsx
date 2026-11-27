"use client";

import { Shdr33 } from "@/components/ui/shdr-33";

/**
 * The voice orb (SHDR-33 shader from orbkit). `demo` loops on its own (hero);
 * `active` follows the live mic `level`; `thinking` while we transcribe or parse.
 */
export function VoiceOrb({
  level = 0,
  active = false,
  demo = false,
  thinking = false,
  size = 132,
}: {
  level?: number;
  active?: boolean;
  demo?: boolean;
  thinking?: boolean;
  size?: number;
}) {
  const state = thinking ? "thinking" : active || demo ? "speaking" : "idle";
  return (
    <Shdr33
      size={size}
      state={state}
      volumes={active ? { input: Math.min(1, level * 1.6), output: Math.min(1, 0.3 + level) } : undefined}
      wrapper="ring"
      wrapperColor="rgba(29,23,48,.18)"
      maxDpr={1.5}
    />
  );
}
