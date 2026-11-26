// Product-cover tiles for the spotlight marquee: example covers drawn as SVG in the
// brand palette (no stock photos). Each is a data URI usable as an <img> src.

const TILES = [
  { kind: "Checklist", title: "Landing page launch", price: "$25", bg: ["#ffcf8a", "#f6a19a"] },
  { kind: "Guide", title: "Cold email that gets replies", price: "$19", bg: ["#c9b7f2", "#f6a19a"] },
  { kind: "Template", title: "Pitch deck, 10 slides", price: "$29", bg: ["#f6a19a", "#c9b7f2"] },
  { kind: "Prompt pack", title: "UI copy prompts", price: "$12", bg: ["#ffcf8a", "#c9b7f2"] },
  { kind: "Checklist", title: "Solana program audit", price: "$49", bg: ["#c9b7f2", "#ffcf8a"] },
  { kind: "Guide", title: "Pricing your freelance work", price: "$15", bg: ["#f6a19a", "#ffcf8a"] },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function wrap(title: string, max = 16) {
  const words = title.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max) {
      lines.push(cur.trim());
      cur = w;
    } else cur += " " + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines.slice(0, 3);
}

function tile(t: (typeof TILES)[number], i: number) {
  const lines = wrap(t.title);
  const ascii = Array.from({ length: 9 }, (_, r) =>
    Array.from({ length: 22 }, (_, c) => " .:-=+*#"[Math.abs(Math.round(Math.sin((c + i * 3) * 0.6) * 3 + Math.cos((r + i) * 0.8) * 3)) % 8]).join(""),
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="0 0 360 360">
<defs><radialGradient id="g" cx="75%" cy="85%" r="85%"><stop offset="0" stop-color="${t.bg[1]}"/><stop offset=".55" stop-color="${t.bg[0]}"/><stop offset="1" stop-color="#f7f7f5"/></radialGradient></defs>
<rect width="360" height="360" fill="url(#g)"/>
<g font-family="ui-monospace,Menlo,monospace" font-size="13" fill="#1d1730" fill-opacity=".14">${ascii.map((l, r) => `<text x="20" y="${70 + r * 16}" xml:space="preserve">${esc(l)}</text>`).join("")}</g>
<text x="24" y="40" font-family="Helvetica,Arial,sans-serif" font-size="15" font-weight="600" fill="#1d1730" fill-opacity=".7">${esc(t.kind)}</text>
<rect x="270" y="20" width="66" height="30" rx="15" fill="#1d1730"/><text x="303" y="40" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="15" font-weight="700" fill="#f7f7f5">${esc(t.price)}</text>
${lines.map((l, k) => `<text x="24" y="${330 - (lines.length - 1 - k) * 34}" font-family="Helvetica,Arial,sans-serif" font-size="30" font-weight="700" letter-spacing="-1" fill="#1d1730">${esc(l)}</text>`).join("")}
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const PRODUCT_TILES = TILES.map(tile);
