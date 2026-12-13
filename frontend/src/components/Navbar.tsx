import { Link, NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? "inline-flex min-h-[40px] items-center rounded-xl bg-[#FDF1ED] px-3.5 py-1.5 text-sm font-semibold text-[#9E3214] ring-1 ring-inset ring-[#D94E28]/25 focus:ring-2 focus:ring-[#D94E28] focus:outline-none"
    : "inline-flex min-h-[40px] items-center rounded-xl px-3.5 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-[#F4F1EA] hover:text-zinc-900 focus:ring-2 focus:ring-[#D94E28] focus:outline-none";
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[#E6E1D8] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="order-1 inline-flex max-w-[65%] items-center gap-2.5 truncate text-base font-bold tracking-[-0.02em] text-zinc-900 focus:ring-2 focus:ring-[#D94E28] focus:outline-none sm:max-w-none sm:text-lg"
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

        <div className="order-2 flex min-w-0 items-center gap-2 sm:gap-3 md:order-3">
          {user ? (
            <span
              title={user.email}
              className="max-w-[120px] truncate rounded-lg bg-[#FAF8F5] px-2.5 py-1 text-xs font-medium text-zinc-600 ring-1 ring-inset ring-[#E6E1D8] sm:max-w-xs sm:text-sm"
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

        <nav
          aria-label="Primary"
          className="order-3 flex w-full flex-wrap items-center gap-1.5 border-t border-[#EFECE6] pt-2.5 md:order-2 md:w-auto md:flex-1 md:border-t-0 md:pt-0"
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
    </header>
  );
}
