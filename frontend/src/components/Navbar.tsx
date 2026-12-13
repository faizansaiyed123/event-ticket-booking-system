import { Link, NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? "inline-flex min-h-[40px] items-center rounded-lg bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
    : "inline-flex min-h-[40px] items-center rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none";
}

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="order-1 max-w-[60%] truncate text-base font-bold tracking-tight text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none sm:max-w-none sm:text-lg"
        >
          Event Ticket Booking
        </Link>

        <div className="order-2 flex min-w-0 items-center gap-2 sm:gap-3 md:order-3">
          {user ? (
            <span
              title={user.email}
              className="max-w-[120px] truncate text-xs font-medium text-slate-600 sm:max-w-xs sm:text-sm"
            >
              {user.email}
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            Log out
          </button>
        </div>

        <nav
          aria-label="Primary"
          className="order-3 flex w-full flex-wrap items-center gap-2 border-t border-slate-100 pt-2 md:order-2 md:w-auto md:flex-1 md:border-t-0 md:pt-0"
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
