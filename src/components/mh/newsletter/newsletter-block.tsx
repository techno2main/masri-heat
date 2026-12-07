import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { Newsletter } from "@/data/types";
import { MediaPreview } from "@/components/mh/media/media-preview";

export function NewsletterBlockArticle({
  newsletter,
  index,
}: {
  newsletter: Newsletter;
  index: number;
}) {
  const block = newsletter.blocks[index]!;
  const key = `${newsletter.id}-${index}`;
  switch (block.kind) {
    case "intro":
      return (
        <p key={key} className="text-lg leading-relaxed text-foreground/90">
          {block.text}
        </p>
      );
    case "heading":
      return (
        <h3 key={key} className="mt-8 font-display text-xl font-semibold text-gold">
          {block.text}
        </h3>
      );
    case "paragraph":
      return (
        <p key={key} className="mt-3 leading-relaxed text-foreground/85">
          {block.text}
        </p>
      );
    case "quote":
      return (
        <blockquote key={key} className="my-6 border-l-2 border-primary/60 pl-4">
          <p className="text-lg italic leading-relaxed text-foreground/90">“{block.text}”</p>
          {block.author && (
            <footer className="mt-2 text-xs uppercase tracking-wider text-primary">
              — {block.author}
            </footer>
          )}
        </blockquote>
      );
    case "image":
      return (
        <figure key={key} className="my-6">
          <MediaPreview
            src={block.src}
            alt={block.caption ?? ""}
            className="max-h-112 w-full rounded-lg"
            mediaClassName="max-h-112 object-cover"
          />
          {block.caption && (
            <figcaption className="mt-2 text-xs text-muted-foreground">{block.caption}</figcaption>
          )}
        </figure>
      );
    case "list":
      return (
        <div key={key} className="mt-5 rounded-lg border border-primary/25 bg-primary/5 p-4">
          {block.title && <p className="font-semibold text-primary">{block.title}</p>}
          <ul className="mt-2 space-y-1.5 text-sm text-foreground/85">
            {block.items.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      );
    case "link":
      return (
        <Link
          key={key}
          to={block.to}
          className="mt-5 inline-flex items-center gap-2 rounded-md border border-primary/50 px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
        >
          {block.label} <ArrowRight className="size-4" />
        </Link>
      );
  }
}
