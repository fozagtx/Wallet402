// Post-cover tiles for the spotlight marquee: example posts drawn as SVG in the
// brand palette (no stock photos). Each is a data URI usable as an <img> src.

const TILES = [
  { kind: "Engineering", title: "How I cut build time in half", price: "$0.05", bg: ["#ffcf8a", "#f6a19a"] },
  { kind: "Teardown", title: "The pricing page that doubled signups", price: "$0.05", bg: ["#c9b7f2", "#f6a19a"] },
  { kind: "Tutorial", title: "Solana program testing, start to finish", price: "$0.10", bg: ["#f6a19a", "#c9b7f2"] },
  { kind: "Newsletter", title: "What I learned from 200 cold emails", price: "$0.02", bg: ["#ffcf8a", "#c9b7f2"] },
  { kind: "Guide", title: "Postgres indexes, explained plainly", price: "$0.05", bg: ["#c9b7f2", "#ffcf8a"] },
  { kind: "Essay", title: "Why our startup stopped using Kubernetes", price: "$0.03", bg: ["#f6a19a", "#ffcf8a"] },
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
<rect x="252" y="20" width="84" height="30" rx="15" fill="#1d1730"/><text x="294" y="40" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="15" font-weight="700" fill="#f7f7f5">${esc(t.price)}</text>
${lines.map((l, k) => `<text x="24" y="${330 - (lines.length - 1 - k) * 34}" font-family="Helvetica,Arial,sans-serif" font-size="30" font-weight="700" letter-spacing="-1" fill="#1d1730">${esc(l)}</text>`).join("")}
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const PRODUCT_TILES = TILES.map(tile);
