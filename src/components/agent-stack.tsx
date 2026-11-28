"use client";

import { motion } from "framer-motion";
import { useState } from "react";

// Agents people already run. Logos: LobeHub icons (MIT); Muse: Meta's icon from ai.meta.com/muse. Square tiles in /public/agents.
const AGENTS = [
  { avatar: "/agents/claudecode.svg", name: "Claude Code" },
  { avatar: "/agents/codex.svg", name: "Codex" },
  { avatar: "/agents/grok.svg", name: "Grok" },
  { avatar: "/agents/muse.svg", name: "Muse" },
  { avatar: "/agents/cursor.svg", name: "Cursor" },
];

/**
 * "Works with" line: square logo tiles stacked edge over edge. Hover or focus one and it
 * lifts out of the stack with its name, while the others step back.
 */
export function AgentStack({ label = "Works with the agents you already run", size = 56, className = "" }: { label?: string; size?: number; className?: string }) {
  const [on, setOn] = useState<number | null>(null);
  const overlap = Math.round(size * 0.3);
  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-3 ${className}`}>
      <ul className="flex items-end pt-7" aria-label="Agents that work with Wallet402" onMouseLeave={() => setOn(null)}>
        {AGENTS.map((a, i) => (
          <motion.li
            key={a.name}
            className="relative"
            style={{ marginLeft: i === 0 ? 0 : -overlap, zIndex: on === i ? 50 : AGENTS.length - i }}
            animate={{ y: on === i ? -10 : 0, scale: on === i ? 1.08 : 1, opacity: on !== null && on !== i ? 0.55 : 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            onMouseEnter={() => setOn(i)}
            onFocus={() => setOn(i)}
            onBlur={() => setOn(null)}
            tabIndex={0}
          >
            <span
              className="block overflow-hidden rounded-[6px] border border-black/[0.12] bg-[#f7f7f5] shadow-[inset_0_1px_rgba(255,255,255,.9),0_10px_24px_rgba(24,24,27,.14),0_2px_6px_rgba(24,24,27,.08)]"
              style={{ width: size, height: size }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs */}
              <img src={a.avatar} alt={a.name} width={size} height={size} className="block size-full" />
            </span>
            <motion.span
              className="chip pointer-events-none absolute -top-7 left-1/2 whitespace-nowrap px-2.5 py-0.5 text-[11px] font-medium"
              initial={false}
              animate={{ opacity: on === i ? 1 : 0, x: "-50%", y: on === i ? 0 : 4 }}
              transition={{ duration: 0.15 }}
              aria-hidden
            >
              {a.name}
            </motion.span>
          </motion.li>
        ))}
      </ul>
      {label ? <span className="text-[13px] text-muted">{label}</span> : null}
    </div>
  );
}
