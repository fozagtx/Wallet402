// Which agent an agent is, and its logo. Logos: LobeHub icons (MIT), square tiles in /public/agents.

export const BRANDS = [
  { id: "claudecode", name: "Claude Code" },
  { id: "codex", name: "Codex" },
  { id: "grok", name: "Grok" },
  { id: "cursor", name: "Cursor" },
  { id: "githubcopilot", name: "Copilot" },
  { id: "other", name: "Other" },
] as const;

export type Brand = (typeof BRANDS)[number]["id"] | "muse";
export const isBrand = (v: unknown): v is Brand => typeof v === "string" && (v === "muse" || BRANDS.some((b) => b.id === v));
const hasLogo = (b: string | null | undefined) => !!b && b !== "other" && b !== "muse" && BRANDS.some((x) => x.id === b);

/** The agent's logo as a square tile. Agents without a known brand get their initial. */
export function AgentLogo({ brand, name, size = 32 }: { brand?: string | null; name: string; size?: number }) {
  const box = "inline-grid shrink-0 place-items-center overflow-hidden rounded-[6px] border border-black/[0.12] bg-[#f7f7f5] shadow-[inset_0_1px_rgba(255,255,255,.9),0_4px_12px_rgba(24,24,27,.10)]";
  if (hasLogo(brand))
    return (
      <span className={box} style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG */}
        <img src={`/agents/${brand}.svg`} alt="" width={size} height={size} className="block size-full" />
      </span>
    );
  return (
    <span className={`${box} font-semibold text-ink/70`} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden>
      {(name.trim()[0] ?? "A").toUpperCase()}
    </span>
  );
}

/** Pick which agent this is: a row of logo tiles. */
export function BrandPicker({ value, onChange }: { value: string; onChange: (b: Brand) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Which agent is it?">
      {BRANDS.map((b) => {
        const on = value === b.id;
        return (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(b.id)}
            className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-[13px] transition-colors ${on ? "border-ink bg-ink text-surface" : "border-line bg-surface text-ink/80 hover:bg-sunk"}`}
          >
            <AgentLogo brand={b.id} name={b.name} size={26} />
            {b.name}
          </button>
        );
      })}
    </div>
  );
}
