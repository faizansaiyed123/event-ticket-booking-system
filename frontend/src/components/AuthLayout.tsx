import type { ReactNode } from "react";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F5F0] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="text-center lg:col-span-6 lg:text-left">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E6E1D8] bg-white px-3.5 py-1.5 shadow-2xs">
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#D94E28] text-white"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5">
                <path d="M2.5 5.5A2 2 0 0 1 4.5 3.5h11a2 2 0 0 1 2 2v2.1a1.9 1.9 0 0 0 0 3.8v3.1a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-3.1a1.9 1.9 0 0 0 0-3.8V5.5Z" />
              </svg>
            </span>
            <span className="text-[11px] font-bold tracking-[0.08em] text-zinc-700 uppercase">
              Event Ticket Booking System
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em] text-zinc-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2.5 text-base leading-relaxed text-zinc-600">{subtitle}</p>

          <dl className="mt-8 hidden space-y-4 border-t border-[#E6E1D8] pt-6 text-sm lg:block">
            <div className="flex items-start gap-3">
              <dt className="mt-0.5 shrink-0 font-bold text-[#D94E28]">01</dt>
              <dd className="text-zinc-700">
                <span className="font-semibold text-zinc-900">Discover upcoming events</span>{" "}
                with instant filters by venue, category, schedule, and ticket price.
              </dd>
            </div>
            <div className="flex items-start gap-3">
              <dt className="mt-0.5 shrink-0 font-bold text-[#D94E28]">02</dt>
              <dd className="text-zinc-700">
                <span className="font-semibold text-zinc-900">Reserve seats accurately</span>{" "}
                against live availability with locked pricing at booking time.
              </dd>
            </div>
            <div className="flex items-start gap-3">
              <dt className="mt-0.5 shrink-0 font-bold text-[#D94E28]">03</dt>
              <dd className="text-zinc-700">
                <span className="font-semibold text-zinc-900">Manage your passes</span>{" "}
                and cancel eligible bookings before event start time.
              </dd>
            </div>
          </dl>
        </div>

        <div className="mx-auto w-full max-w-md lg:col-span-6 lg:max-w-none">
          <div className="overflow-hidden rounded-2xl border border-[#E6E1D8] border-t-4 border-t-[#D94E28] bg-white p-6 shadow-sm sm:p-8">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
