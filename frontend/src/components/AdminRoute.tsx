import { Link, Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { Navbar } from "./Navbar";
import { PRIMARY_BUTTON_CLASS, SURFACE_CARD_CLASS } from "./ui/uiClasses";

export function AdminRoute() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#F7F5F0] text-zinc-900">
        <Navbar />
        <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
          <div
            role="alert"
            className={`${SURFACE_CARD_CLASS} border-t-4 border-t-rose-600 p-6 text-center sm:p-8`}
          >
            <p className="text-[11px] font-bold tracking-[0.08em] text-rose-700 uppercase">
              Access Denied
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-zinc-900">
              Admin privileges are required
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Your account does not have permission to access event administration tools.
            </p>
            <Link to="/" className={`${PRIMARY_BUTTON_CLASS} mt-6`}>
              Return to Upcoming Events
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return <Outlet />;
}
