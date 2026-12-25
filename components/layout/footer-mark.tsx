"use client";

import { useEffect, useRef } from "react";

/** The original footer artwork, with normalized path lengths for stroke drawing. */
export function FooterMark() {
  const mark = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const element = mark.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.95) {
          element.dataset.drawing = "true";
        } else if (!entry.isIntersecting) {
          delete element.dataset.drawing;
        }
      },
      { threshold: [0, 0.95] },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      delete element.dataset.drawing;
    };
  }, []);

  return (
    <svg
      ref={mark}
      data-footer-mark
      aria-hidden="true"
      className="h-full w-auto overflow-visible"
      viewBox="0 0 1000 760"
      fill="none"
      strokeWidth={28}
      strokeLinejoin="round"
    >
      <path
        pathLength="1"
        className="dune-mark-helmet"
        stroke="#FFFFFF"
        strokeLinecap="round"
        d="M205 430 H155 V360 H202 C220 230 315 145 420 122 V72 Q420 52 440 52 H480 V20 H520 V52 H560 Q580 52 580 72 V122 C685 145 780 230 798 360 H845 V430 H205 Z"
      />
      <path
        pathLength="1"
        className="dune-mark-detail"
        stroke="#FFFFFF"
        strokeLinecap="square"
        d="M440 175 V62 H560 V175 M500 62 V145"
      />
      <path
        pathLength="1"
        className="dune-mark-goggles"
        stroke="#F9B800"
        strokeLinecap="round"
        d="M205 505 H265 V475 H735 V505 H795 V575 H735 V595 L680 665 H570 L530 615 Q500 575 470 615 L430 665 H320 L265 595 V575 H205 Z"
      />
    </svg>
  );
}
