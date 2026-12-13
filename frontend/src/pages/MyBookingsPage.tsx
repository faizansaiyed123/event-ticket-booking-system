import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { fetchMyBookings } from "../api/bookings";
import { ApiError } from "../api/client";
import { BookingCard } from "../components/BookingCard";
import { CancelBookingDialog } from "../components/CancelBookingDialog";
import { Navbar } from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import type { BookingItem } from "../types/booking";

export function MyBookingsPage() {
  const { accessToken, logout } = useAuth();

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedBookingForCancel, setSelectedBookingForCancel] =
    useState<BookingItem | null>(null);
  const [cancellationBanner, setCancellationBanner] = useState<BookingItem | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const loadBookings = useCallback(
    async (signal?: AbortSignal, options: { silent?: boolean } = {}) => {
      if (!accessToken) {
        return;
      }

      if (!options.silent) {
        setIsLoading(true);
        setErrorMessage(null);
      }

      try {
        const items = await fetchMyBookings(accessToken, signal);
        if (!signal?.aborted) {
          setBookings(items);
          setErrorMessage(null);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          logout("Your session expired. Please sign in again.");
          return;
        }
        if (!signal?.aborted && !options.silent) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : "Failed to load your bookings. Please try again.",
          );
        }
      } finally {
        if (!signal?.aborted && !options.silent) {
          setIsLoading(false);
        }
      }
    },
    [accessToken, logout],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadBookings(controller.signal);
    return () => controller.abort();
  }, [loadBookings, reloadCount]);

  const handleRetry = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  const handleCancelSuccess = useCallback((updatedBooking: BookingItem) => {
    setBookings((current) =>
      current.map((item) => (item.id === updatedBooking.id ? updatedBooking : item)),
    );
    setSelectedBookingForCancel(null);
    setCancellationBanner(updatedBooking);
  }, []);

  const handleStaleBookingDetected = useCallback(() => {
    void loadBookings(undefined, { silent: true });
  }, [loadBookings]);

  const confirmedCount = useMemo(
    () => bookings.filter((item) => item.status === "confirmed").length,
    [bookings],
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your confirmed tickets, booking history, and cancellation status.
            </p>
          </div>
          {!isLoading && !errorMessage ? (
            <p className="text-sm font-medium text-slate-500">
              {confirmedCount} confirmed · {bookings.length} total
            </p>
          ) : null}
        </div>

        {cancellationBanner ? (
          <div
            role="status"
            className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="font-semibold break-words">
                Booking cancelled for {cancellationBanner.event.name}
              </p>
              <p className="mt-0.5 text-emerald-800">
                {cancellationBanner.tickets}{" "}
                {cancellationBanner.tickets === 1 ? "seat has" : "seats have"} been
                restored to event availability.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/"
                className="inline-flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              >
                Browse Upcoming Events
              </Link>
              <button
                type="button"
                onClick={() => setCancellationBanner(null)}
                className="min-h-[40px] rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-medium text-emerald-800 transition hover:bg-emerald-100 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        {isLoading ? (
          <div
            role="status"
            aria-label="Loading your bookings"
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            <span className="sr-only">Loading your bookings...</span>
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-5 w-24 rounded-full bg-slate-200" />
                <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
                <div className="mt-4 h-4 w-full rounded bg-slate-100" />
                <div className="mt-2 h-4 w-2/3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-rose-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-base font-semibold text-rose-800">
              Could not load your bookings
            </h2>
            <p className="mt-1 text-sm break-words text-rose-700">{errorMessage}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              Try again
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">No bookings yet</h2>
            <p className="mt-2 text-sm text-slate-600">
              You have not booked any tickets yet. Explore upcoming events to reserve seats.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex min-h-[42px] items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              Browse Upcoming Events
            </Link>
          </div>
        ) : (
          <section
            aria-label="Your bookings list"
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onCancelClick={(clickedBooking) =>
                  setSelectedBookingForCancel(clickedBooking)
                }
              />
            ))}
          </section>
        )}
      </main>

      {selectedBookingForCancel && accessToken ? (
        <CancelBookingDialog
          booking={selectedBookingForCancel}
          accessToken={accessToken}
          onClose={() => setSelectedBookingForCancel(null)}
          onUnauthorized={() => logout("Your session expired. Please sign in again.")}
          onCancelSuccess={handleCancelSuccess}
          onStaleBookingDetected={handleStaleBookingDetected}
        />
      ) : null}
    </div>
  );
}
