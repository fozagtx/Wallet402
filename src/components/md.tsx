import type { ReactNode } from "react";

/** Minimal, safe markdown: headings, bullets, numbered lists, bold, code, paragraphs. No HTML. */
export function Md({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(
      <Tag key={blocks.length} className={`my-2 ${list.ordered ? "list-decimal" : "list-disc"} pl-5`}>
        {list.items.map((t, i) => (
          <li key={i} className="py-0.5">
            {inline(t)}
          </li>
        ))}
      </Tag>,
    );
    list = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-*]\s+(.*)/);
    const num = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (bullet || num) {
      const ordered = !!num;
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? num)![1]);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = line.match(/^#{1,6}\s+(.*)/);
    if (h) blocks.push(<p key={blocks.length} className="mt-3 font-semibold">{inline(h[1])}</p>);
    else blocks.push(<p key={blocks.length} className="my-2">{inline(line)}</p>);
  }
  flush();
  return <div className="text-[15px] leading-relaxed">{blocks}</div>;
}

function inline(t: string): ReactNode[] {
  return t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : part.startsWith("`") && part.endsWith("`") ? (
      <code key={i} className="num rounded bg-sunk px-1 text-[13px]">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}
