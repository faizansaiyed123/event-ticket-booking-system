import { Link } from "react-router-dom";

import { PublicHeroCarousel } from "../components/PublicHeroCarousel";
import {
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SURFACE_CARD_CLASS,
} from "../components/ui/uiClasses";

const CAPABILITIES = [
  {
    number: "01",
    title: "Discover upcoming events",
    description:
      "Browse scheduled upcoming events and search or filter by event name, venue, category, schedule window, and ticket price range.",
  },
  {
    number: "02",
    title: "Reserve seats accurately",
    description:
      "Select ticket quantities against live remaining seat availability with total price locked from the event ticket price at booking time.",
  },
  {
    number: "03",
    title: "Manage your passes",
    description:
      "Review confirmed and cancelled bookings with timestamps and cancel eligible passes before an event begins.",
  },
] as const;

export function PublicLandingPage() {
  return (
    <div className="min-h-screen bg-[#F7F5F0] text-zinc-900">
      <header className="sticky top-0 z-20 border-b border-[#E6E1D8] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="inline-flex min-w-0 items-center gap-2.5 text-base font-bold tracking-[-0.02em] text-zinc-900 focus:ring-2 focus:ring-[#D94E28] focus:outline-none sm:text-lg"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D94E28] text-white shadow-xs"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path d="M2.5 5.5A2 2 0 0 1 4.5 3.5h11a2 2 0 0 1 2 2v2.1a1.9 1.9 0 0 0 0 3.8v3.1a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-3.1a1.9 1.9 0 0 0 0-3.8V5.5Z" />
              </svg>
            </span>
            <span className="truncate">Event Ticket Booking</span>
          </Link>

          <nav aria-label="Public navigation" className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center rounded-xl border border-[#D8D2C7] bg-white px-3.5 py-2 text-sm font-semibold text-zinc-800 transition hover:border-[#BEB5A6] hover:bg-[#FAF8F5] focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex min-h-[40px] items-center rounded-xl bg-[#D94E28] px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#BF3E1B] focus:ring-2 focus:ring-[#D94E28] focus:ring-offset-2 focus:outline-none"
            >
              Register
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <section
          aria-label="Event Ticket Booking System overview"
          className="animate-fade-up grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12"
        >
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#E6E1D8] bg-white px-3 py-1 text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase shadow-2xs">
              Event Ticket Booking System
            </p>
            <h1 className="mt-4 text-3xl leading-tight font-bold tracking-[-0.03em] text-zinc-900 sm:text-5xl">
              Discover live events. Reserve your seats with confidence.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg">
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

          <div className="lg:col-span-6">
            <PublicHeroCarousel />
          </div>
        </section>

        <section
          aria-labelledby="capabilities-heading"
          className="animate-fade-up mt-14 border-t border-[#E6E1D8] pt-10 sm:mt-16 sm:pt-12"
        >
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase">
              Core Capabilities
            </p>
            <h2
              id="capabilities-heading"
              className="mt-1.5 text-2xl font-bold tracking-[-0.025em] text-zinc-900 sm:text-3xl"
            >
              Built for clear booking and pass management
            </h2>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
            {CAPABILITIES.map((item) => (
              <article
                key={item.number}
                className={`${SURFACE_CARD_CLASS} flex flex-col justify-between p-6 transition duration-200 hover:border-[#CFC6B8]`}
              >
                <div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FDF1ED] text-xs font-bold text-[#9E3214]">
                    {item.number}
                  </span>
                  <h3 className="mt-4 text-lg font-bold tracking-[-0.015em] text-zinc-900">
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

      <footer className="border-t border-[#E6E1D8] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="font-semibold text-zinc-900">Event Ticket Booking System</p>
          <div className="flex items-center gap-4">
            <Link
              to="/login"
              className="font-medium text-zinc-700 underline-offset-4 hover:text-[#D94E28] hover:underline"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="font-semibold text-[#D94E28] underline-offset-4 hover:text-[#BF3E1B] hover:underline"
            >
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
