import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The social card is the sign-in panel, full width: a fine ASCII field, a soft
// colour bloom with dithered pixels at its edge, and one short line in the middle.

export const alt = "Wallet402: spending cards for AI agents. Pay USDC on Solana, get a real Visa card number in about 60 seconds.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const W = 1200;
const H = 630;
const INK = "#1d1730";
const PAPER = "#efeeea";
const RAMP = " .:-=+*#%@";
const CW = 8.4; // ASCII cell width (Geist Mono at 14px)
const CH = 15;
const COLS = Math.ceil(W / CW);
const ROWS = Math.ceil(H / CH);
const BLOOM = { x: 0.9, y: 1.04, r: 0.34 }; // centre and radius, as fractions of width

/** Same field as the sign-in page's animation, frozen at one moment. */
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

/** ASCII rows as plain strings; cleared behind the words and inside the bloom. */
function asciiRows() {
  return Array.from({ length: ROWS }, (_, y) => {
    let row = "";
    for (let x = 0; x < COLS; x++) {
      const px = (x * CW) / W;
      const py = (y * CH) / H;
      const centre = Math.hypot((px - 0.5) / 0.36, (py - 0.5) / 0.34); // < 1 behind the words
      const bloom = Math.hypot(px - BLOOM.x, (py - BLOOM.y) * (H / W)) / BLOOM.r; // < 1 inside the bloom
      if (centre < 1 || bloom < 0.72) {
        row += " ";
        continue;
      }
      row += RAMP[Math.floor(field(x, y) * (RAMP.length - 1))];
    }
    return row;
  });
}

/** Small square pixels scattered along the bloom's rim, thinning outward. */
function ditherPixels() {
  const out: { x: number; y: number; s: number; c: string; o: number }[] = [];
  const colors = ["#ffcf8a", "#f6a19a", "#c9b7f2"];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1600; i++) {
    const a = rand() * Math.PI * 2;
    const d = 0.6 + Math.pow(rand(), 1.6) * 0.75; // fraction of the bloom radius, denser near the rim
    const x = (BLOOM.x + Math.cos(a) * BLOOM.r * d) * W;
    const y = BLOOM.y * H + Math.sin(a) * BLOOM.r * d * W;
    if (x < 0 || x > W || y < 0 || y > H) continue;
    const s = d < 0.8 ? 12 : d < 0.98 ? 9 : 6;
    out.push({ x: Math.round(x / s) * s, y: Math.round(y / s) * s, s, c: colors[i % 3], o: Math.min(1, Math.max(0.35, 1.5 - d)) });
  }
  return out;
}

async function googleFont(family: string, weight: number) {
  return fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`, { headers: { "User-Agent": "curl/8" } })
    .then((r) => r.text())
    .then((css) => css.match(/src:\s*url\(([^)]+\.ttf)\)/)?.[1])
    .then((url) => (url ? fetch(url).then((r) => r.arrayBuffer()) : null))
    .catch(() => null);
}

async function fonts() {
  const regular = await readFile(join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf"));
  const [semibold, mono] = await Promise.all([googleFont("Geist", 600), googleFont("Geist+Mono", 400)]);
  return [
    { name: "Geist", data: regular, weight: 400 as const, style: "normal" as const },
    ...(semibold ? [{ name: "Geist", data: semibold, weight: 600 as const, style: "normal" as const }] : []),
    ...(mono ? [{ name: "Geist Mono", data: mono, weight: 400 as const, style: "normal" as const }] : []),
  ];
}

export default async function Image() {
  const rows = asciiRows();
  const pixels = ditherPixels();
  const bx = BLOOM.x * W;
  const by = BLOOM.y * H;
  const br = BLOOM.r * W;

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", background: PAPER, fontFamily: "Geist", color: INK, overflow: "hidden" }}>
        {/* fine ASCII field */}
        <div style={{ position: "absolute", left: 0, top: 0, display: "flex", flexDirection: "column", fontFamily: "Geist Mono", fontSize: 14, lineHeight: `${CH}px`, color: "rgba(29,23,48,0.30)", whiteSpace: "pre" }}>
          {rows.map((r, i) => (
            <div key={i} style={{ display: "flex", height: CH }}>
              {r}
            </div>
          ))}
        </div>

        {/* soft colour bloom */}
        <div
          style={{
            position: "absolute",
            left: bx - br,
            top: by - br,
            width: br * 2,
            height: br * 2,
            borderRadius: br,
            background: "radial-gradient(circle at 50% 50%, #fbf3ff 0%, #c9b7f2 22%, #f6a19a 48%, #ffcf8a 66%, rgba(255,207,138,0) 74%)",
          }}
        />

        {/* dithered pixels along the rim */}
        {pixels.map((p, i) => (
          <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: p.s, height: p.s, background: p.c, opacity: p.o }} />
        ))}

        {/* brand, top left: the stack mark, no wordmark in the mark itself */}
        <div style={{ position: "absolute", left: 56, top: 48, display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ position: "relative", width: 34, height: 34, borderRadius: 9, background: INK, overflow: "hidden", display: "flex" }}>
            <div style={{ position: "absolute", left: 7, top: 7, width: 16, height: 11, borderRadius: 3, background: "#c9b7f2" }} />
            <div style={{ position: "absolute", left: 9, top: 11, width: 16, height: 11, borderRadius: 3, background: "#f6a19a" }} />
            <div style={{ position: "absolute", left: 11, top: 15, width: 16, height: 11, borderRadius: 3, background: "#fbfbf8" }} />
            <div style={{ position: "absolute", left: 13, top: 17, width: 4, height: 3, borderRadius: 1, background: "#edff00" }} />
          </div>
          <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: -0.8 }}>Wallet402</div>
        </div>

        {/* the line, centred */}
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", fontSize: 84, fontWeight: 600, lineHeight: 0.98, letterSpacing: -4 }}>
            <div>Spending cards</div>
            <div>for AI agents.</div>
          </div>
          <div style={{ marginTop: 26, display: "flex", alignItems: "center", gap: 10, fontSize: 26, color: "rgba(29,23,48,0.82)" }}>
            <div style={{ width: 26, height: 26, borderRadius: 999, background: "#2775CA", color: "white", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>$</div>
            <div>Pay USDC on</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 3, marginLeft: 4 }}>
              {["#9945FF", "#5b8bf0", "#14F195"].map((c) => (
                <div key={c} style={{ width: 22, height: 5, background: c, transform: "skewX(-30deg)" }} />
              ))}
            </div>
            <div>Solana, get a card in ~60 s</div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: await fonts() },
  );
}
