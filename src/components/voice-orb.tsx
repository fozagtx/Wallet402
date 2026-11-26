"use client";

/**
 * The voice animation: rings that swell with the live mic level. With `demo` it
 * loops on its own (the hero); otherwise it follows `level` from the AnalyserNode.
 */
export function VoiceOrb({ level = 0, active = false, demo = false, size = 132 }: { level?: number; active?: boolean; demo?: boolean; size?: number }) {
  const s = 1 + (active ? level * 0.55 : 0);
  return (
    <div aria-hidden className="relative grid place-items-center" style={{ width: size, height: size }}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`absolute inset-0 rounded-full ${demo || active ? "orb-ring" : ""}`}
          style={{
            background: "radial-gradient(circle at 35% 30%, var(--glow-1), var(--glow-2) 55%, var(--glow-3))",
            opacity: 0.28 - i * 0.07,
            transform: demo ? undefined : `scale(${1 + (s - 1) * (1 + i * 0.6)})`,
            animationDelay: `${i * 0.45}s`,
            transition: "transform 80ms linear",
          }}
        />
      ))}
      <span
        className={`relative rounded-full ${demo ? "orb-core" : ""}`}
        style={{
          width: size * 0.5,
          height: size * 0.5,
          background: "radial-gradient(circle at 35% 30%, #fff6e6, var(--glow-2) 60%, var(--glow-3))",
          boxShadow: "0 10px 40px -10px rgba(29,23,48,.35)",
          transform: demo ? undefined : `scale(${s})`,
          transition: "transform 80ms linear",
        }}
      />
      {demo || active ? <Bars /> : null}
    </div>
  );
}

function Bars() {
  return (
    <span className="absolute flex h-6 items-center gap-[3px]">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="wave-bar w-[3px] rounded-full bg-ink/70" style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}
