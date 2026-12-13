import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "./ui/BrandLogo";

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? "inline-flex min-h-[40px] items-center rounded-xl bg-[#FDF1ED] px-3.5 py-1.5 text-sm font-semibold text-[#9E3214] ring-1 ring-inset ring-[#D94E28]/25 transition duration-150 focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
    : "inline-flex min-h-[40px] items-center rounded-xl px-3.5 py-1.5 text-sm font-medium text-zinc-600 transition duration-150 hover:bg-[#F4F1EA] hover:text-zinc-900 focus:ring-2 focus:ring-[#D94E28] focus:outline-none";
}

function mobileNavLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? "flex min-h-[44px] w-full items-center rounded-xl bg-[#FDF1ED] px-3.5 py-2 text-sm font-semibold text-[#9E3214] ring-1 ring-inset ring-[#D94E28]/25 transition duration-150 focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
    : "flex min-h-[44px] w-full items-center rounded-xl px-3.5 py-2 text-sm font-medium text-zinc-700 transition duration-150 hover:bg-[#F4F1EA] hover:text-zinc-900 focus:ring-2 focus:ring-[#D94E28] focus:outline-none";
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  function handleLogout() {
    setIsMobileMenuOpen(false);
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[#E6E1D8] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
          <Link
            to="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className="order-1 max-w-[72%] rounded-lg focus:ring-2 focus:ring-[#D94E28] focus:outline-none sm:max-w-none"
          >
            <BrandLogo />
          </Link>

          {/* Hamburger button only on very small/narrow screens (<640px) */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((open) => !open)}
            aria-expanded={isMobileMenuOpen}
            aria-controls="authenticated-mobile-menu"
            aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="order-2 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#D8D2C7] bg-white text-zinc-800 transition duration-150 hover:bg-[#FAF8F5] active:scale-95 focus:ring-2 focus:ring-[#D94E28] focus:outline-none sm:hidden"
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

          {/* Normal user actions on sm+ screens */}
          <div className="order-2 hidden min-w-0 items-center gap-2.5 sm:flex md:order-3">
            {user ? (
              <span
                title={user.email}
                className="max-w-[160px] truncate rounded-lg bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-zinc-600 ring-1 ring-inset ring-[#E6E1D8] md:max-w-[220px] md:text-sm"
              >
                {user.email}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] shrink-0 cursor-pointer rounded-xl border border-[#D8D2C7] bg-white px-3.5 py-1.5 text-sm font-semibold text-zinc-800 transition duration-150 hover:border-[#BEB5A6] hover:bg-[#FAF8F5] active:scale-[0.98] focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
            >
              Log out
            </button>
          </div>

          {/* Primary nav visible on sm+ (inline on md+, neat full row on sm) */}
          <nav
            aria-label="Primary"
            className="order-3 hidden w-full flex-wrap items-center gap-1.5 border-t border-[#EFECE6] pt-2.5 sm:flex md:order-2 md:w-auto md:flex-1 md:border-t-0 md:pt-0"
          >
            <NavLink to="/" end className={navLinkClass}>
              Upcoming Events
            </NavLink>
            <NavLink to="/bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
            {user?.role === "admin" ? (
              <NavLink to="/admin" className={navLinkClass}>
                Admin Dashboard
              </NavLink>
            ) : null}
          </nav>
        </div>

        {/* Mobile hamburger menu drawer for very narrow screens (<640px) */}
        {isMobileMenuOpen ? (
          <div
            id="authenticated-mobile-menu"
            className="animate-fade-up mt-3 space-y-2 border-t border-[#EFECE6] pt-3 sm:hidden"
          >
            {user ? (
              <p
                title={user.email}
                className="truncate rounded-xl bg-[#FAF8F5] px-3.5 py-2 text-xs font-medium text-zinc-600 ring-1 ring-inset ring-[#E6E1D8]"
              >
                Signed in as {user.email}
              </p>
            ) : null}
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
              <NavLink
                to="/"
                end
                onClick={() => setIsMobileMenuOpen(false)}
                className={mobileNavLinkClass}
              >
                Upcoming Events
              </NavLink>
              <NavLink
                to="/bookings"
                onClick={() => setIsMobileMenuOpen(false)}
                className={mobileNavLinkClass}
              >
                My Bookings
              </NavLink>
              {user?.role === "admin" ? (
                <NavLink
                  to="/admin"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={mobileNavLinkClass}
                >
                  Admin Dashboard
                </NavLink>
              ) : null}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl border border-[#D8D2C7] bg-white px-4 py-2 text-sm font-semibold text-zinc-800 transition duration-150 hover:bg-[#FAF8F5] active:scale-[0.99] focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
            >
              Log out
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
