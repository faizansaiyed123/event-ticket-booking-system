import { useEffect, useState } from "react";

import auditoriumImg from "../assets/event-auditorium.jpg";
import concertImg from "../assets/event-concert.jpg";
import venuePassImg from "../assets/event-venue.jpg";

interface HeroSlide {
  id: string;
  tag: string;
  title: string;
  caption: string;
  image: string;
  imageAlt: string;
}

const SLIDES: HeroSlide[] = [
  {
    id: "concerts",
    tag: "Live Shows & Stages",
    title: "Concerts, festivals, and cultural evenings",
    caption:
      "Explore upcoming schedules with transparent ticket pricing and live venue capacity.",
    image: concertImg,
    imageAlt: "Performers on a warm-lit cultural hall stage in front of a live audience",
  },
  {
    id: "venues",
    tag: "Scheduled Venues",
    title: "Conferences, workshops, and keynote halls",
    caption:
      "Filter directly by event name, venue, category, date window, and ticket price range.",
    image: auditoriumImg,
    imageAlt: "Modern wood-paneled auditorium filled with attendees during a keynote session",
  },
  {
    id: "passes",
    tag: "Confirmed Passes",
    title: "Accurate seat reservations & self-service passes",
    caption:
      "Track every confirmed booking with locked ticket prices and pre-start cancellation.",
    image: venuePassImg,
    imageAlt: "Tactile cream paper event passes beside architectural brass venue doors",
  },
];

export function PublicHeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      return;
    }

    const timer = window.setTimeout(() => {
      setActiveIndex((current) => (current + 1) % SLIDES.length);
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [activeIndex, isPaused]);

  const currentSlide = SLIDES[activeIndex];

  function handlePrev() {
    setActiveIndex((current) => (current - 1 + SLIDES.length) % SLIDES.length);
  }

  function handleNext() {
    setActiveIndex((current) => (current + 1) % SLIDES.length);
  }

  return (
    <section
      aria-label="Event showcase slider"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="overflow-hidden rounded-2xl border border-[#E6E1D8] bg-white p-3 shadow-xs sm:p-4"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-zinc-900 sm:aspect-[16/9]">
        {SLIDES.map((slide, index) => {
          const isCurrent = index === activeIndex;
          return (
            <img
              key={slide.id}
              src={slide.image}
              alt={slide.imageAlt}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-500 ease-out ${
                isCurrent ? "scale-100 opacity-100" : "pointer-events-none scale-[1.03] opacity-0"
              }`}
            />
          );
        })}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-zinc-950/90 via-zinc-950/40 to-zinc-950/10"
        />

        <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-6">
          <span className="inline-flex items-center rounded-full border border-white/25 bg-zinc-950/55 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-[#FDBA74] uppercase backdrop-blur-xs">
            {currentSlide.tag}
          </span>
          <h2 className="mt-2 text-lg leading-snug font-bold tracking-[-0.015em] text-white sm:text-xl">
            {currentSlide.title}
          </h2>
          <p className="mt-1 max-w-lg text-xs leading-relaxed text-zinc-200 sm:text-sm">
            {currentSlide.caption}
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Choose slide">
          {SLIDES.map((slide, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`Show slide ${index + 1}: ${slide.tag}`}
                onClick={() => setActiveIndex(index)}
                className={`h-2.5 cursor-pointer rounded-full transition-all duration-200 focus:ring-2 focus:ring-[#D94E28] focus:outline-none ${
                  selected ? "w-7 bg-[#D94E28]" : "w-2.5 bg-[#D4CDC0] hover:bg-zinc-500"
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous slide"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#D8D2C7] bg-white text-zinc-700 transition duration-150 hover:border-[#BEB5A6] hover:bg-[#FAF8F5] hover:text-zinc-900 active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4">
              <path
                fillRule="evenodd"
                d="M9.78 4.22a.75.75 0 0 1 0 1.06L7.06 8l2.72 2.72a.75.75 0 1 1-1.06 1.06L5.47 8.53a.75.75 0 0 1 0-1.06l3.25-3.25a.75.75 0 0 1 1.06 0Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next slide"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#D8D2C7] bg-white text-zinc-700 transition duration-150 hover:border-[#BEB5A6] hover:bg-[#FAF8F5] hover:text-zinc-900 active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4">
              <path
                fillRule="evenodd"
                d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
