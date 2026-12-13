import { useEffect, useState } from "react";

interface HeroSlide {
  id: string;
  tag: string;
  title: string;
  caption: string;
  accentColor: string;
  variant: "concert" | "auditorium" | "pass";
}

const SLIDES: HeroSlide[] = [
  {
    id: "concerts",
    tag: "Live Shows & Stages",
    title: "Concerts, festivals, and cultural evenings",
    caption: "Explore upcoming schedules with transparent ticket pricing and live venue capacity.",
    accentColor: "#D94E28",
    variant: "concert",
  },
  {
    id: "venues",
    tag: "Scheduled Venues",
    title: "Conferences, workshops, and keynote halls",
    caption: "Filter directly by event name, venue, category, date window, and ticket price range.",
    accentColor: "#0F766E",
    variant: "auditorium",
  },
  {
    id: "passes",
    tag: "Confirmed Passes",
    title: "Accurate seat reservations & self-service passes",
    caption: "Track every confirmed booking with locked ticket prices and pre-start cancellation.",
    accentColor: "#B45309",
    variant: "pass",
  },
];

function SlideArtwork({ variant }: { variant: HeroSlide["variant"] }) {
  if (variant === "concert") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 420 220"
        fill="none"
        className="h-44 w-full sm:h-52"
      >
        <rect width="420" height="220" rx="16" fill="#FAF8F5" />
        {/* Stage arcs */}
        <path
          d="M40 175C85 110 140 80 210 80C280 80 335 110 380 175"
          stroke="#E6E1D8"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <path
          d="M85 175C120 130 160 108 210 108C260 108 300 130 335 175"
          stroke="#D4CDC0"
          strokeWidth="2"
        />
        {/* Stage spotlight beams */}
        <path d="M130 24L95 162H165L130 24Z" fill="#D94E28" fillOpacity="0.1" />
        <path d="M290 24L255 162H325L290 24Z" fill="#D94E28" fillOpacity="0.08" />
        {/* Perforated featured ticket card */}
        <rect
          x="96"
          y="48"
          width="228"
          height="112"
          rx="14"
          fill="#FFFFFF"
          stroke="#D8D2C7"
          strokeWidth="1.5"
        />
        <line
          x1="248"
          y1="56"
          x2="248"
          y2="152"
          stroke="#D8D2C7"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <rect x="114" y="66" width="58" height="16" rx="8" fill="#FDF1ED" />
        <rect x="122" y="72" width="42" height="4" rx="2" fill="#D94E28" />
        <rect x="114" y="94" width="114" height="10" rx="5" fill="#18181B" />
        <rect x="114" y="112" width="84" height="7" rx="3.5" fill="#A1A1AA" />
        <rect x="114" y="132" width="64" height="12" rx="6" fill="#0F766E" fillOpacity="0.15" />
        <rect x="122" y="136" width="48" height="4" rx="2" fill="#0F766E" />
        {/* Stub mark */}
        <rect x="266" y="70" width="38" height="38" rx="8" fill="#FAF8F5" stroke="#E6E1D8" />
        <path d="M276 89L282 95L294 83" stroke="#D94E28" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="266" y="122" width="38" height="6" rx="3" fill="#18181B" />
        <rect x="272" y="134" width="26" height="5" rx="2.5" fill="#A1A1AA" />
      </svg>
    );
  }

  if (variant === "auditorium") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 420 220"
        fill="none"
        className="h-44 w-full sm:h-52"
      >
        <rect width="420" height="220" rx="16" fill="#FAF8F5" />
        {/* Main stage */}
        <rect x="90" y="34" width="240" height="36" rx="10" fill="#18181B" />
        <rect x="155" y="49" width="110" height="6" rx="3" fill="#F7F5F0" fillOpacity="0.85" />
        {/* Seat rows */}
        {[96, 126, 156].map((y, rowIdx) => (
          <g key={y}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((col) => {
              const x = 86 + col * 32;
              const isSelected = (rowIdx === 0 && (col === 3 || col === 4)) || (rowIdx === 1 && col === 5);
              return (
                <rect
                  key={x}
                  x={x}
                  y={y}
                  width="22"
                  height="18"
                  rx="5"
                  fill={isSelected ? "#D94E28" : "#FFFFFF"}
                  stroke={isSelected ? "#BF3E1B" : "#D4CDC0"}
                  strokeWidth="1.5"
                />
              );
            })}
          </g>
        ))}
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 220"
      fill="none"
      className="h-44 w-full sm:h-52"
    >
      <rect width="420" height="220" rx="16" fill="#FAF8F5" />
      {/* Back pass */}
      <rect
        x="72"
        y="46"
        width="244"
        height="130"
        rx="14"
        fill="#EFECE6"
        stroke="#D8D2C7"
        strokeWidth="1.5"
      />
      {/* Front confirmed pass */}
      <rect
        x="104"
        y="34"
        width="248"
        height="140"
        rx="14"
        fill="#FFFFFF"
        stroke="#0F766E"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <rect x="104" y="34" width="6" height="140" rx="3" fill="#0F766E" />
      <rect x="128" y="54" width="76" height="18" rx="9" fill="#ECFDF5" />
      <circle cx="139" cy="63" r="4" fill="#0F766E" />
      <rect x="148" y="61" width="46" height="4" rx="2" fill="#0F766E" />
      <rect x="128" y="88" width="144" height="11" rx="5.5" fill="#18181B" />
      <rect x="128" y="108" width="102" height="7" rx="3.5" fill="#A1A1AA" />
      <line x1="128" y1="132" x2="328" y2="132" stroke="#E6E1D8" strokeDasharray="4 4" />
      <rect x="128" y="144" width="62" height="12" rx="6" fill="#FAF8F5" stroke="#D8D2C7" />
      <rect x="272" y="144" width="56" height="12" rx="6" fill="#FDF1ED" />
    </svg>
  );
}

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

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % SLIDES.length);
    }, 5500);

    return () => window.clearInterval(timer);
  }, [isPaused]);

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
      className="rounded-2xl border border-[#E6E1D8] bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="overflow-hidden rounded-xl border border-[#EFECE6] bg-[#FAF8F5]">
        <SlideArtwork variant={currentSlide.variant} />
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <span
            className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase"
            style={{
              backgroundColor: `${currentSlide.accentColor}15`,
              color: currentSlide.accentColor,
            }}
          >
            {currentSlide.tag}
          </span>
          <h2 className="mt-2 text-lg font-bold tracking-[-0.015em] text-zinc-900">
            {currentSlide.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">
            {currentSlide.caption}
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 pt-1 sm:justify-end">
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
                    selected ? "w-6 bg-[#D94E28]" : "w-2.5 bg-[#D4CDC0] hover:bg-zinc-500"
                  }`}
                />
              );
            })}
          </div>

          <div className="ml-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous slide"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#D8D2C7] bg-white text-zinc-700 transition hover:bg-[#FAF8F5] hover:text-zinc-900 active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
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
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-[#D8D2C7] bg-white text-zinc-700 transition hover:bg-[#FAF8F5] hover:text-zinc-900 active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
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
      </div>
    </section>
  );
}
