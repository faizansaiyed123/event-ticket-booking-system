import { useState } from "react";
import { Link } from "react-router-dom";

import auditoriumImg from "../assets/event-auditorium.jpg";
import concertImg from "../assets/event-concert.jpg";
import venuePassImg from "../assets/event-venue.jpg";
import { PublicHeroCarousel } from "../components/PublicHeroCarousel";
import { BrandLogo } from "../components/ui/BrandLogo";
import {
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SURFACE_CARD_CLASS,
} from "../components/ui/uiClasses";

const CAPABILITIES = [
  {
    number: "01",
    eyebrow: "Live Event Discovery",
    title: "Discover upcoming events",
    description:
      "Browse scheduled upcoming events and search or filter by event name, venue, category, schedule window, and ticket price range.",
    image: concertImg,
    imageAlt: "Live musicians performing on a warmly lit hall stage",
  },
  {
    number: "02",
    eyebrow: "Real-Time Capacity",
    title: "Reserve seats accurately",
    description:
      "Select ticket quantities against live remaining seat availability with total price locked from the event ticket price at booking time.",
    image: auditoriumImg,
    imageAlt: "Tiered architectural auditorium seating during a live presentation",
  },
  {
    number: "03",
    eyebrow: "Self-Service Passes",
    title: "Manage your passes",
    description:
      "Review confirmed and cancelled bookings with timestamps and cancel eligible passes before an event begins.",
    image: venuePassImg,
    imageAlt: "Cream event entrance passes resting beside brushed brass theater doors",
  },
] as const;

export function PublicLandingPage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-zinc-900">
      <header className="sticky top-0 z-20 border-b border-[#E6E1D8] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/"
              className="min-w-0 rounded-lg focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
            >
              <BrandLogo />
            </Link>

            <nav
              aria-label="Public navigation"
              className="hidden items-center gap-2.5 sm:flex"
            >
              <Link
                to="/login"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D8D2C7] bg-white px-3.5 py-2 text-sm font-semibold text-zinc-800 transition duration-150 hover:border-[#BEB5A6] hover:bg-[#FAF8F5] active:scale-[0.98] focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[40px] items-center rounded-xl bg-[#D94E28] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition duration-150 hover:bg-[#BF3E1B] active:scale-[0.98] focus:ring-2 focus:ring-[#D94E28] focus:ring-offset-2 focus:outline-none"
              >
                Register
              </Link>
            </nav>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((open) => !open)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="public-mobile-menu"
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#D8D2C7] bg-white text-zinc-800 transition duration-150 hover:bg-[#FAF8F5] active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none sm:hidden"
            >
              {isMobileMenuOpen ? (
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                  <path
                    fillRule="evenodd"
                    d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75ZM2 10a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 5.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </button>
          </div>

          {isMobileMenuOpen ? (
            <div
              id="public-mobile-menu"
              className="animate-fade-up mt-3 flex flex-col gap-2 border-t border-[#EFECE6] pt-3 sm:hidden"
            >
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`${SECONDARY_BUTTON_CLASS} w-full`}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`${PRIMARY_BUTTON_CLASS} w-full`}
              >
                Register
              </Link>
            </div>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-7xl overflow-x-hidden px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <section
          aria-label="Event Ticket Booking System overview"
          className="animate-fade-up grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10"
        >
          <div className="lg:col-span-5">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E6E1D8] bg-white px-3 py-1 text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase shadow-2xs">
              Event Ticket Booking System
            </p>
            <h1 className="mt-4 text-3xl leading-[1.12] font-bold tracking-[-0.03em] text-zinc-900 sm:text-4xl lg:text-5xl">
              Discover live events. Reserve your seats with confidence.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
              Explore upcoming concerts, conferences, and workshops with transparent ticket pricing, real-time seat availability, and direct booking management.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/register" className={PRIMARY_BUTTON_CLASS}>
                Create an account
              </Link>
              <Link to="/login" className={SECONDARY_BUTTON_CLASS}>
                Sign in to book tickets
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <PublicHeroCarousel />
          </div>
        </section>

        <section
          aria-labelledby="capabilities-heading"
          className="animate-fade-up mt-14 border-t border-[#E6E1D8] pt-10 sm:mt-16 sm:pt-12"
        >
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase">
              How It Works
            </p>
            <h2
              id="capabilities-heading"
              className="mt-1.5 text-2xl font-bold tracking-[-0.025em] text-zinc-900 sm:text-3xl"
            >
              Built for clear booking and pass management
            </h2>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-3">
            {CAPABILITIES.map((item) => (
              <article
                key={item.number}
                className={`${SURFACE_CARD_CLASS} group overflow-hidden transition duration-200 hover:border-[#CFC6B8] hover:shadow-sm`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-900">
                  <img
                    src={item.image}
                    alt={item.imageAlt}
                    className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-zinc-950/75 via-zinc-950/20 to-transparent"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-4">
                    <span className="inline-flex items-center rounded-full border border-white/25 bg-zinc-950/60 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase backdrop-blur-xs">
                      {item.eyebrow}
                    </span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#D94E28] text-xs font-bold text-white">
                      {item.number}
                    </span>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <h3 className="text-lg font-bold tracking-[-0.015em] text-zinc-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                    {item.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-12 border-t border-[#E6E1D8] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <BrandLogo />
          <p className="text-xs text-zinc-500 sm:text-sm">
            Live event discovery, ticket reservation, and pass management.
          </p>
        </div>
      </footer>
    </div>
  );
}
