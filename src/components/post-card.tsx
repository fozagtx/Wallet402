import Link from "next/link";
import type { ReactNode } from "react";

/**
 * One post in the library. Same look as the feature cards: a soft panel with the
 * cover inset at the top, title and teaser, and a quiet footer.
 */
export function PostCard({
  href,
  external,
  image,
  source,
  badge,
  title,
  text,
  footer,
}: {
  href: string;
  external?: boolean;
  image?: string | null;
  source: string;
  badge: ReactNode;
  title: string;
  text?: string | null;
  footer: ReactNode;
}) {
  const body = (
    <>
      <div className="relative overflow-hidden rounded-[11px] border border-black/[0.08] bg-sunk">
        {image ? (
          // Cover image from the post itself.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
        ) : (
          <div className="aspect-[16/9] w-full bg-[radial-gradient(circle_at_75%_85%,#f6a19a,#ffcf8a_45%,#f7f7f5_80%)]" />
        )}
        <span className="absolute left-2.5 top-2.5 rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-medium text-ink shadow-[0_2px_8px_rgba(24,24,27,0.12)] backdrop-blur">
          {badge}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-1 pb-1 pt-4">
        <span className="text-[12px] font-medium text-muted">{source}</span>
        <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-[-0.025em] text-ink">{title}</h3>
        {text ? <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-ink/65">{text}</p> : null}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-dashed border-line pt-3 text-[12px] text-muted">{footer}</div>
      </div>
    </>
  );
  const cls =
    "surface group flex h-full flex-col p-3 transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[inset_0_1px_rgba(255,255,255,0.9),0_18px_40px_rgba(24,24,27,0.12)]";
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}
