import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Social card in the sign-in page's style: words on the left, a thin divider,
// and an ASCII + dither field on the right. Rendered once at build time.

export const alt = "TalkTuapay: request money at the speed of thought. Sell to humans and agents, get paid in USDC on Solana.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#1d1730";
const PAPER = "#efeeea";
const RAMP = " .:-=+*#%@";
const CELL_W = 11;
const CELL_H = 18;
const FIELD_W = 560;
const COLS = Math.floor(FIELD_W / CELL_W);
const ROWS = Math.ceil(630 / CELL_H);

/** The same interference field the sign-in page animates, frozen at one moment. */
function field(x: number, y: number) {
  const nx = x / COLS;
  const ny = y / ROWS;
  const t = 2;
  const v =
    Math.sin(nx * 9 + t * 0.9) * 0.35 +
    Math.sin(ny * 7 - t * 0.7 + nx * 3) * 0.35 +
    Math.sin((nx + ny) * 12 + t * 1.3) * 0.2 +
    Math.sin(Math.hypot(nx - 0.6, ny - 0.4) * 22 - t * 2) * 0.25;
  return Math.max(0, Math.min(1, (v + 1) / 2));
}

/** Dither colour blocks bloom from the lower right, like the sign-in panel. */
function bloom(x: number, y: number) {
  const d = Math.hypot(x / COLS - 0.78, y / ROWS - 0.8);
  return Math.max(0, 1 - d / 0.55);
}

const BLOCKS = ["#ffcf8a", "#f6a19a", "#c9b7f2"];

async function fonts() {
  const regular = await readFile(join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf"));
  // A heavier cut for the headline, fetched as TTF; falls back to regular if offline.
  const semibold = await fetch("https://fonts.googleapis.com/css2?family=Geist:wght@600", { headers: { "User-Agent": "curl/8" } })
    .then((r) => r.text())
    .then((css) => css.match(/src:\s*url\(([^)]+\.ttf)\)/)?.[1])
    .then((url) => (url ? fetch(url).then((r) => r.arrayBuffer()) : null))
    .catch(() => null);
  return [
    { name: "Geist", data: regular, weight: 400 as const, style: "normal" as const },
    ...(semibold ? [{ name: "Geist", data: semibold, weight: 600 as const, style: "normal" as const }] : []),
  ];
}

export default async function Image() {
  const rows = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => {
      const v = field(x, y);
      const b = bloom(x, y);
      const ch = RAMP[Math.floor(v * (RAMP.length - 1))];
      // fade the ASCII toward the edges so it reads as a soft field, not a wall
      const edge = Math.min(1, x / 6, (COLS - 1 - x) / 6, y / 4, (ROWS - 1 - y) / 4);
      const block = b > 0.15 && (x * 7 + y * 13) % 5 < Math.round(b * 5) ? BLOCKS[(x + y) % 3] : null;
      return { ch, alpha: (0.1 + v * 0.5) * Math.max(0.15, edge), block, b };
    }),
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, fontFamily: "Geist", color: INK }}>
        {/* left: words */}
        <div style={{ width: 640, height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 40, height: 40, borderRadius: 11, background: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 28, height: 28, borderRadius: 999, background: "radial-gradient(circle at 35% 30%, #fff6e6, #f6a19a 55%, #c9b7f2)", display: "flex", alignItems: "center", justifyContent: "center", gap: 2 }}>
                {[7, 14, 10, 5].map((h, i) => (
                  <div key={i} style={{ width: 2.5, height: h, borderRadius: 2, background: INK }} />
                ))}
              </div>
            </div>
            <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -1 }}>TalkTuapay</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 74, fontWeight: 600, lineHeight: 0.98, letterSpacing: -3.5 }}>Request money at the speed of thought.</div>
            <div style={{ marginTop: 26, fontSize: 30, color: "rgba(29,23,48,0.72)", letterSpacing: -0.5 }}>Sell to humans and agents. Get paid.</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 22, color: "rgba(29,23,48,0.8)" }}>
            <div style={{ width: 24, height: 24, borderRadius: 999, background: "#2775CA", color: "white", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center" }}>$</div>
            <div>USDC on Solana</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 3, marginLeft: 4 }}>
              {["#9945FF", "#5b8bf0", "#14F195"].map((c) => (
                <div key={c} style={{ width: 22, height: 5, background: c, transform: "skewX(-30deg)" }} />
              ))}
            </div>
          </div>
        </div>

        {/* the divider */}
        <div style={{ width: 1, height: "100%", background: "rgba(29,23,48,0.15)" }} />

        {/* right: ASCII + dither */}
        <div style={{ width: FIELD_W - 1, height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {rows.map((row, y) => (
            <div key={y} style={{ display: "flex", height: CELL_H }}>
              {row.map((c, x) =>
                c.block ? (
                  <div key={x} style={{ width: CELL_W, height: CELL_H, background: c.block, opacity: 0.35 + c.b * 0.6 }} />
                ) : (
                  <div key={x} style={{ width: CELL_W, height: CELL_H, display: "flex", justifyContent: "center", fontSize: 14, color: `rgba(29,23,48,${c.alpha.toFixed(3)})` }}>
                    {c.ch === " " ? "" : c.ch}
                  </div>
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: await fonts() },
  );
}
