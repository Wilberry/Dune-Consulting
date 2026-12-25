"use client";

import { useEffect } from "react";

export function ScrollMotion({ pathname }: { pathname: string }) {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>(
        ".page-motion [data-scroll-reveal]",
      ),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.revealed = "true";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -36px 0px", threshold: 0 },
    );
    for (const element of elements) {
      // Already-visible content should never disappear after hydration.
      if (element.getBoundingClientRect().top >= window.innerHeight)
        observer.observe(element);
    }
    return () => observer.disconnect();
  }, [pathname]);
  return null;
}
