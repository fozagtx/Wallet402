"use client";

import { MaskedAvatars } from "@/components/ui/masked-avatars";

// Agents people already run, shown as a stack. Logos: LobeHub icons (MIT), on round tiles in /public/agents.
const AGENTS = [
  { avatar: "/agents/claudecode.svg", name: "Claude Code" },
  { avatar: "/agents/codex.svg", name: "Codex" },
  { avatar: "/agents/grok.svg", name: "Grok" },
  { avatar: "/agents/cursor.svg", name: "Cursor" },
  { avatar: "/agents/githubcopilot.svg", name: "Copilot" },
];

/** "Works with" line: the avatar stack and a short label. Hover a logo to see its name. */
export function AgentStack({ label = "Works with the agents you already run", size = 44, className = "" }: { label?: string; size?: number; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      {/* The stack draws wider than its box by (size - column); reserve that so the label doesn't overlap. */}
      <span className="inline-flex" style={{ paddingRight: size - Math.round(size * 0.62) }}>
        <MaskedAvatars avatars={AGENTS} size={size} border={3} column={Math.round(size * 0.62)} movement={0.5} ringed={false} />
      </span>
      <span className="text-[13px] text-muted">{label}</span>
    </div>
  );
}
