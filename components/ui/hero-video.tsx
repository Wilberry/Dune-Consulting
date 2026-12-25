"use client";

import { useEffect, useRef } from "react";

export function HeroVideo({ src, title }: { src: string; title: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Native video controls remain available; do not autoplay under reduced motion.
    if (!motion.matches) void element.play().catch(() => {});
    const onChange = () => {
      if (motion.matches) element.pause();
    };
    motion.addEventListener("change", onChange);
    return () => motion.removeEventListener("change", onChange);
  }, []);
  return (
    <video
      ref={video}
      aria-label={title}
      className="size-full object-cover"
      loop
      muted
      controls
      preload="metadata"
      playsInline
      src={src}
    />
  );
}
