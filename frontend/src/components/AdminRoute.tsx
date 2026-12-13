import { Link, Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { Navbar } from "./Navbar";

export function AdminRoute() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar />
        <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm sm:p-8"
          >
            <p className="text-xs font-semibold tracking-wide text-rose-600 uppercase">
              Access Denied
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Admin privileges are required
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Your account does not have permission to access event administration tools.
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              Return to Upcoming Events
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return <Outlet />;
}
