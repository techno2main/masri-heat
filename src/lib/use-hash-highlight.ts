import { useEffect } from "react";

export function scrollToAndHighlight(element: HTMLElement) {
  const previousStyles = {
    scrollMarginTop: element.style.scrollMarginTop,
    border: element.style.getPropertyValue("border"),
    borderPriority: element.style.getPropertyPriority("border"),
    outline: element.style.outline,
    outlineOffset: element.style.outlineOffset,
    boxShadow: element.style.boxShadow,
    backgroundColor: element.style.backgroundColor,
    transition: element.style.transition,
  };
  const restore = () => {
    element.removeAttribute("data-arrival-highlight");
    const { border, borderPriority, ...styleProperties } = previousStyles;
    Object.assign(element.style, styleProperties);
    if (border) element.style.setProperty("border", border, borderPriority);
    else element.style.removeProperty("border");
  };

  element.style.scrollMarginTop = "7rem";
  element.scrollIntoView({ behavior: "smooth", block: "start" });
  element.setAttribute("data-arrival-highlight", "true");
  element.style.transition =
    "border-color 180ms ease, outline-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease";
  element.style.setProperty("border", "3px solid #edb84c", "important");
  element.style.outline = "3px solid hsl(var(--primary))";
  element.style.outlineOffset = "3px";
  element.style.boxShadow =
    "0 0 0 7px hsl(var(--primary) / 0.22), 0 0 34px hsl(var(--primary) / 0.58)";
  element.style.backgroundColor = "hsl(var(--primary) / 0.10)";
  const timer = window.setTimeout(restore, 8000);
  return () => {
    window.clearTimeout(timer);
    restore();
  };
}

export function useHashHighlight(hash: string, ready: boolean, navigationKey = "") {
  useEffect(() => {
    if (!hash || !ready) return;
    let targetId = hash.startsWith("#") ? hash.slice(1) : hash;
    try {
      targetId = decodeURIComponent(targetId);
    } catch {
      // Keep the original fragment if it contains malformed percent-encoding.
    }

    let attempts = 0;
    let retryTimer = 0;
    let removeHighlight: () => void = () => {};

    const seek = () => {
      const found = document.getElementById(targetId);
      if (found) {
        removeHighlight = scrollToAndHighlight(found);
      } else if (attempts++ < 60) {
        retryTimer = window.setTimeout(seek, 100);
      }
    };

    seek();
    return () => {
      window.clearTimeout(retryTimer);
      removeHighlight();
    };
  }, [hash, ready, navigationKey]);
}
