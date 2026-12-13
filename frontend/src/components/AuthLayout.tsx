import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { AuthVisualPanel } from "./AuthVisualPanel";
import { BrandLogo } from "./ui/BrandLogo";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F7F5F0] lg:grid lg:grid-cols-2">
      {/* Left half: Full-height edge-to-edge event visual panel on large screens */}
      <aside
        aria-label="Event showcase"
        className="hidden lg:block lg:min-h-screen"
      >
        <AuthVisualPanel />
      </aside>

      {/* Right half: Balanced form workspace */}
      <div className="flex min-h-screen flex-col justify-between px-4 py-6 sm:px-8 lg:px-12 xl:px-16">
        <header className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="min-w-0 rounded-lg focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
          >
            <BrandLogo />
          </Link>

          <Link
            to="/"
            className="shrink-0 text-xs font-semibold text-zinc-600 underline-offset-4 transition hover:text-zinc-900 hover:underline focus:ring-2 focus:ring-[#D94E28] focus:outline-none sm:text-sm"
          >
            Back to home
          </Link>
        </header>

        <main className="animate-fade-up mx-auto my-auto w-full max-w-md py-8">
          <div className="rounded-2xl border border-[#E6E1D8] border-t-4 border-t-[#D94E28] bg-white p-6 shadow-xs sm:p-8">
            <div className="border-b border-[#EFECE6] pb-5">
              <p className="text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase">
                Account Access
              </p>
              <h1 className="mt-1.5 text-2xl font-bold tracking-[-0.025em] text-zinc-900 sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                {subtitle}
              </p>
            </div>

            <div className="mt-6">{children}</div>
          </div>
        </main>

        <div aria-hidden="true" className="hidden h-4 lg:block" />
      </div>
    </div>
  );
}
