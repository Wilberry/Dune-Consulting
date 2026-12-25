"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";

const subscribe = () => () => {};
const hydrated = () => true;
const serverSnapshot = () => false;

export function PartnerMarquee({
  partners,
}: {
  partners: { name: string; image: string }[];
}) {
  const [paused, setPaused] = useState(false);
  const ready = useSyncExternalStore(subscribe, hydrated, serverSnapshot);
  return (
    <div className="mt-10">
      <div
        className="partner-marquee"
        aria-label="Partner organisations"
        role="region"
        tabIndex={0}
        data-paused={paused}
        data-ready={ready}
      >
        <div className="partner-track">
          {[0, 1].map((copy) => (
            <div
              key={copy}
              className="partner-copy"
              aria-hidden={copy === 1 ? true : undefined}
            >
              {partners.map((partner) => (
                <div
                  key={partner.name}
                  className="border-line bg-off-white flex h-20 min-w-44 items-center justify-center rounded-xl border px-4 sm:min-w-52"
                >
                  <Image
                    src={partner.image}
                    sizes="(min-width: 640px) 144px, 128px"
                    alt={copy === 0 ? `${partner.name} logo` : ""}
                    width={220}
                    height={80}
                    className="h-11 w-32 object-contain sm:h-12 sm:w-36"
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button
        hidden={!ready}
        type="button"
        className="partner-motion-toggle text-muted hover:text-navy ml-auto flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold"
        onClick={() => setPaused((value) => !value)}
      >
        {paused ? (
          <Play size={14} aria-hidden />
        ) : (
          <Pause size={14} aria-hidden />
        )}
        {paused ? "Resume partner logos" : "Pause partner logos"}
      </button>
    </div>
  );
}
