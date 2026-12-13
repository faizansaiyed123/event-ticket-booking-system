import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { fetchMyBookings } from "../api/bookings";
import { ApiError } from "../api/client";
import { BookingCard } from "../components/BookingCard";
import { CancelBookingDialog } from "../components/CancelBookingDialog";
import { Navbar } from "../components/Navbar";
import { AlertBanner } from "../components/ui/AlertBanner";
import { PRIMARY_BUTTON_CLASS, SURFACE_CARD_CLASS } from "../components/ui/uiClasses";
import { useAuth } from "../context/AuthContext";
import type { BookingItem } from "../types/booking";

export function MyBookingsPage() {
  const { accessToken, logout } = useAuth();
  const navigate = useNavigate();

  const handleUnauthorized = useCallback(() => {
    logout("Your session expired. Please sign in again.");
    navigate("/login", { replace: true });
  }, [logout, navigate]);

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
          handleUnauthorized();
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
    [accessToken, handleUnauthorized],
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
    <div className="min-h-screen bg-[#F7F5F0] text-zinc-900">
      <Navbar />

      <main className="animate-fade-up mx-auto max-w-7xl overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 border-b border-[#E6E1D8] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase">
              Your Passes
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] text-zinc-900 sm:text-4xl">
              My Bookings
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600 sm:text-base">
              Review confirmed tickets, locked prices at booking, and cancellation status.
            </p>
          </div>
          {!isLoading && !errorMessage ? (
            <p className="tabular-nums inline-flex shrink-0 items-center self-start rounded-full border border-[#E6E1D8] bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 shadow-2xs sm:self-auto sm:text-sm">
              {confirmedCount} confirmed · {bookings.length} total
            </p>
          ) : null}
        </div>

        {cancellationBanner ? (
          <AlertBanner
            tone="success"
            title={`Booking cancelled for ${cancellationBanner.event.name}`}
            className="mt-6"
            action={
              <>
                <Link
                  to="/"
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                >
                  Browse Upcoming Events
                </Link>
                <button
                  type="button"
                  onClick={() => setCancellationBanner(null)}
                  className="min-h-[40px] rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                >
                  Dismiss
                </button>
              </>
            }
          >
            {cancellationBanner.tickets}{" "}
            {cancellationBanner.tickets === 1 ? "seat has" : "seats have"} been restored
            to event availability.
          </AlertBanner>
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
                className={`${SURFACE_CARD_CLASS} h-72 animate-pulse p-5`}
              >
                <div className="h-5 w-24 rounded-full bg-[#EFECE6]" />
                <div className="mt-4 h-6 w-3/4 rounded bg-[#EFECE6]" />
                <div className="mt-4 h-4 w-full rounded bg-[#F5F2EC]" />
                <div className="mt-2 h-4 w-2/3 rounded bg-[#F5F2EC]" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <AlertBanner
            tone="error"
            title="Could not load your bookings"
            className="mt-8 p-5"
            action={
              <button
                type="button"
                onClick={handleRetry}
                className={PRIMARY_BUTTON_CLASS}
              >
                Try again
              </button>
            }
          >
            {errorMessage}
          </AlertBanner>
        ) : bookings.length === 0 ? (
          <div className={`${SURFACE_CARD_CLASS} mt-8 p-10 text-center`}>
            <h2 className="text-lg font-bold tracking-[-0.015em] text-zinc-900">
              No bookings yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
              You have not booked any tickets yet. Explore upcoming events to reserve seats.
            </p>
            <Link to="/" className={`${PRIMARY_BUTTON_CLASS} mt-5`}>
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
          onUnauthorized={handleUnauthorized}
          onCancelSuccess={handleCancelSuccess}
          onStaleBookingDetected={handleStaleBookingDetected}
        />
      ) : null}
    </div>
  );
}
