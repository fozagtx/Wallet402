// The free part of a post: the opening paragraphs, up to a length, never mid-paragraph
// when it can be avoided. Headings, images and link-only lines are skipped.

export function teaserOf(markdown: string, max = 700): string {
  const paras = markdown
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !/^#{1,6}\s/.test(p) && !/^!\[/.test(p) && !/^\[[^\]]*\]\([^)]*\)$/.test(p) && !/^[-*_]{3,}$/.test(p));
  let out = "";
  for (const p of paras) {
    if (!out) {
      out = p.length > max ? `${p.slice(0, max).replace(/\s+\S*$/, "")}…` : p;
      continue;
    }
    if (out.length + p.length + 2 > max) break;
    out += `\n\n${p}`;
  }
  return out;
}

export const wordCount = (md: string) => (md.match(/[A-Za-z0-9’'-]+/g) ?? []).length;
