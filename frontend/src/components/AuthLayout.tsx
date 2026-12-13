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
    <div className="min-h-screen bg-[#F7F5F0] px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 pb-6">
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
      </div>

      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="animate-fade-up hidden lg:col-span-6 lg:block">
          <AuthVisualPanel />
        </div>

        <div className="animate-fade-up mx-auto flex w-full max-w-md flex-col justify-center lg:col-span-6 lg:max-w-none">
          <div className="rounded-2xl border border-[#E6E1D8] border-t-4 border-t-[#D94E28] bg-white p-6 shadow-xs sm:p-8">
            <div className="border-b border-[#EFECE6] pb-5">
              <p className="text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase">
                Account Access
              </p>
              <h1 className="mt-1.5 text-2xl font-bold tracking-[-0.025em] text-zinc-900 sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{subtitle}</p>
            </div>

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
