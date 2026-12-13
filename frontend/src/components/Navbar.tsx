import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            to="/"
            className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg"
          >
            Event Ticket Booking
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-4 sm:flex">
            <Link
              to="/"
              className="text-sm font-medium text-indigo-600 transition hover:text-indigo-700"
            >
              Upcoming Events
            </Link>
          </nav>
        </div>

        <div className="flex min-w-0 items-center gap-3">
          {user ? (
            <span
              title={user.email}
              className="max-w-[160px] truncate text-xs font-medium text-slate-600 sm:max-w-xs sm:text-sm"
            >
              {user.email}
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
