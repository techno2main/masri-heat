import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";
import type { Post } from "@/data/types";
export function usePostCommentHighlight(
  post: Post,
  open: boolean,
  setOpen: (open: boolean) => void,
) {
  const { hash } = useLocation();
  useEffect(() => {
    if (
      hash.startsWith("comment-") &&
      post.comments.some((comment) => `comment-${comment.id}` === hash)
    ) {
      setOpen(true);
    }
  }, [hash, post.comments, setOpen]);
  useEffect(() => {
    if (!hash.startsWith("comment-") || !open) return;
    const target = document.getElementById(hash);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!target) return;
    target.classList.add("ring-2", "ring-primary", "rounded-lg");
    const timer = window.setTimeout(
      () => target.classList.remove("ring-2", "ring-primary", "rounded-lg"),
      3500,
    );
    return () => window.clearTimeout(timer);
  }, [hash, open]);
}
