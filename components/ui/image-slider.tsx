"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

const slides = [
  {
    src: "/images/slide1/ambulance_paramedic.webp",
    alt: "Ambulance paramedic and safety team preparing for an emergency response",
  },
  {
    src: "/images/slide1/IMG-20261115-WA0006.jpg.jpeg",
    alt: "HSE training session in progress",
  },
  {
    src: "/images/slide1/IMG-20261115-WA0009.jpg.jpeg",
    alt: "Participants taking part in practical HSE training",
  },
  {
    src: "/images/slide1/IMG-20261115-WA0014.jpg.jpeg",
    alt: "Dune Consulting team supporting a safety operation",
  },
  {
    src: "/images/slide1/IMG-20261115-WA0020.jpg.jpeg",
    alt: "Safety professionals collaborating during training",
  },
];

export function ImageSlider() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stopForPreference = () => {
      if (preference.matches) setPlaying(false);
    };
    stopForPreference();
    preference.addEventListener("change", stopForPreference);
    return () => preference.removeEventListener("change", stopForPreference);
  }, []);

  useEffect(() => {
    if (!playing || hovered) return;
    const intervalId = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [playing, hovered]);

  const select = (index: number) => {
    setPlaying(false);
    setActiveSlide((index + slides.length) % slides.length);
  };

  return (
    <div
      role="region"
      aria-label="Our Story image gallery"
      aria-roledescription="carousel"
      className="relative h-full w-full overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div
        className="flex h-full transition-transform duration-700 ease-in-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${activeSlide * 100}%)` }}
      >
        {slides.map((slide, index) => (
          <div
            key={slide.src}
            role="group"
            aria-label={`${index + 1} of ${slides.length}`}
            aria-roledescription="slide"
            aria-hidden={index !== activeSlide}
            className="relative h-full min-w-full"
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>
      <div className="dune-carousel-controls absolute bottom-3 left-1/2 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center gap-0.5 rounded-full border border-white/30 p-1">
        <button
          type="button"
          aria-label="Previous image"
          onClick={() => select(activeSlide - 1)}
          className="grid size-9 shrink-0 place-items-center rounded-full text-white hover:bg-white/15"
        >
          <ChevronLeft size={18} />
        </button>
        <span aria-live={playing ? "off" : "polite"} className="sr-only">
          Image {activeSlide + 1} of {slides.length}
        </span>
        <div className="flex items-center gap-0.5">
          {slides.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              aria-label={`Show image ${index + 1}`}
              aria-current={index === activeSlide ? "true" : undefined}
              onClick={() => select(index)}
              className="grid size-7 shrink-0 place-items-center rounded-full"
            >
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full border border-white/80 transition-colors ${index === activeSlide ? "bg-amber" : "bg-white/45"}`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Next image"
          onClick={() => select(activeSlide + 1)}
          className="grid size-9 shrink-0 place-items-center rounded-full text-white hover:bg-white/15"
        >
          <ChevronRight size={18} />
        </button>
        <button
          type="button"
          aria-label={playing ? "Pause slideshow" : "Play slideshow"}
          onClick={() => setPlaying(!playing)}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
        >
          {playing ? <Pause size={17} /> : <Play size={17} />}
        </button>
      </div>
    </div>
  );
}
