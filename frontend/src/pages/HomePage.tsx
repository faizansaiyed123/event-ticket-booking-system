import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import { fetchUpcomingEvents, searchUpcomingEvents } from "../api/events";
import { BookingModal } from "../components/BookingModal";
import { EventCard } from "../components/EventCard";
import {
  EMPTY_EVENT_FILTER_VALUES,
  EventFilters,
  type EventFilterFormValues,
} from "../components/EventFilters";
import { Navbar } from "../components/Navbar";
import { AlertBanner } from "../components/ui/AlertBanner";
import {
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SURFACE_CARD_CLASS,
} from "../components/ui/uiClasses";
import { useAuth } from "../context/AuthContext";
import type { BookingItem } from "../types/booking";
import type { EventItem, EventSearchFilters } from "../types/event";
import { formatTicketPrice } from "../utils/format";

export function HomePage() {
  const { accessToken, logout } = useAuth();
  const navigate = useNavigate();

  const handleUnauthorized = useCallback(() => {
    logout("Your session expired. Please sign in again.");
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [filterValues, setFilterValues] = useState<EventFilterFormValues>(
    EMPTY_EVENT_FILTER_VALUES,
  );
  const [appliedFilters, setAppliedFilters] = useState<EventSearchFilters | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [bookingBanner, setBookingBanner] = useState<BookingItem | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const hasLoadedOnceRef = useRef(false);

  const loadEvents = useCallback(
    async (signal?: AbortSignal, options: { silent?: boolean } = {}) => {
      if (!accessToken) {
        return;
      }

      const showLoadingState = !options.silent && !hasLoadedOnceRef.current;
      if (!options.silent) {
        setIsLoading(true);
        setErrorMessage(null);
      }

      try {
        const items = appliedFilters
          ? await searchUpcomingEvents(accessToken, appliedFilters, signal)
          : await fetchUpcomingEvents(accessToken, signal);

        if (!signal?.aborted) {
          hasLoadedOnceRef.current = true;
          setEvents(items);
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
              : "Failed to load upcoming events. Please try again.",
          );
        }
      } finally {
        if (!signal?.aborted && (!options.silent || showLoadingState)) {
          setIsLoading(false);
        }
      }
    },
    [accessToken, appliedFilters, handleUnauthorized],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadEvents(controller.signal);
    return () => controller.abort();
  }, [loadEvents, reloadCount]);

  const handleRetry = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  const handleApplyFilters = useCallback((filters: EventSearchFilters) => {
    setBookingBanner(null);
    setAppliedFilters(filters);
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilterValues(EMPTY_EVENT_FILTER_VALUES);
    setBookingBanner(null);
    if (appliedFilters === null) {
      setReloadCount((count) => count + 1);
    } else {
      setAppliedFilters(null);
    }
  }, [appliedFilters]);

  const handleBookingSuccess = useCallback(
    (booking: BookingItem) => {
      setBookingBanner(booking);
      setEvents((currentEvents) =>
        currentEvents.map((item) =>
          item.id === booking.event_id
            ? {
                ...item,
                seats_available: Math.max(0, item.seats_available - booking.tickets),
              }
            : item,
        ),
      );
      void loadEvents(undefined, { silent: true });
    },
    [loadEvents],
  );

  const handleStaleEventDetected = useCallback(() => {
    void loadEvents(undefined, { silent: true });
  }, [loadEvents]);

  const selectedEvent = useMemo(
    () => events.find((item) => item.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );

  const knownCategories = useMemo(
    () => Array.from(new Set(events.map((item) => item.category))).sort(),
    [events],
  );

  const hasActiveSearch = appliedFilters !== null;

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-zinc-900">
      <Navbar />

      <main className="animate-fade-up mx-auto max-w-7xl overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 border-b border-[#E6E1D8] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase">
              Live Box Office
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] text-zinc-900 sm:text-4xl">
              Upcoming Events
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600 sm:text-base">
              Browse scheduled shows, compare ticket prices, and reserve available seats.
            </p>
          </div>
          {!isLoading && !errorMessage ? (
            <p className="tabular-nums inline-flex shrink-0 items-center self-start rounded-full border border-[#E6E1D8] bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 shadow-2xs sm:self-auto sm:text-sm">
              {events.length} {events.length === 1 ? "event" : "events"} available
            </p>
          ) : null}
        </div>

        <EventFilters
          values={filterValues}
          categories={knownCategories}
          isSearching={isLoading}
          hasActiveSearch={hasActiveSearch}
          onChange={setFilterValues}
          onApply={handleApplyFilters}
          onReset={handleResetFilters}
        />

        {bookingBanner ? (
          <AlertBanner
            tone="success"
            title={`Booking confirmed for ${bookingBanner.event.name}`}
            className="mt-6"
            action={
              <>
                <Link
                  to="/bookings"
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                >
                  View My Bookings
                </Link>
                <button
                  type="button"
                  onClick={() => setBookingBanner(null)}
                  className="min-h-[40px] rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                >
                  Dismiss
                </button>
              </>
            }
          >
            {bookingBanner.tickets}{" "}
            {bookingBanner.tickets === 1 ? "ticket" : "tickets"} reserved · Total{" "}
            <span className="tabular-nums font-semibold">
              {formatTicketPrice(bookingBanner.total_price)}
            </span>
          </AlertBanner>
        ) : null}

        {isLoading ? (
          <div
            role="status"
            aria-label="Loading upcoming events"
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            <span className="sr-only">Loading upcoming events...</span>
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className={`${SURFACE_CARD_CLASS} h-72 animate-pulse p-5`}
              >
                <div className="flex items-center justify-between">
                  <div className="h-11 w-11 rounded-xl bg-[#EFECE6]" />
                  <div className="h-5 w-20 rounded-full bg-[#EFECE6]" />
                </div>
                <div className="mt-5 h-6 w-3/4 rounded bg-[#EFECE6]" />
                <div className="mt-4 h-4 w-full rounded bg-[#F5F2EC]" />
                <div className="mt-2 h-4 w-2/3 rounded bg-[#F5F2EC]" />
                <div className="mt-10 h-11 w-full rounded-xl bg-[#EFECE6]" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <AlertBanner
            tone="error"
            title={
              hasActiveSearch
                ? "Could not search upcoming events"
                : "Could not load upcoming events"
            }
            className="mt-8 p-5"
            action={
              <>
                <button
                  type="button"
                  onClick={handleRetry}
                  className={PRIMARY_BUTTON_CLASS}
                >
                  Try again
                </button>
                {hasActiveSearch ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className={SECONDARY_BUTTON_CLASS}
                  >
                    Clear Filters
                  </button>
                ) : null}
              </>
            }
          >
            {errorMessage}
          </AlertBanner>
        ) : events.length === 0 ? (
          <div className={`${SURFACE_CARD_CLASS} mt-8 p-10 text-center`}>
            <h2 className="text-lg font-bold tracking-[-0.015em] text-zinc-900">
              {hasActiveSearch ? "No matching events" : "No upcoming events"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
              {hasActiveSearch
                ? "No upcoming events matched your current search filters. Try adjusting or clearing them."
                : "There are no scheduled upcoming events right now. Please check back later."}
            </p>
            {hasActiveSearch ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className={`${SECONDARY_BUTTON_CLASS} mt-5`}
              >
                Clear Filters
              </button>
            ) : null}
          </div>
        ) : (
          <section
            aria-label="Upcoming events list"
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBookClick={(clickedEvent) => setSelectedEventId(clickedEvent.id)}
              />
            ))}
          </section>
        )}
      </main>

      {selectedEvent && accessToken ? (
        <BookingModal
          event={selectedEvent}
          accessToken={accessToken}
          onClose={() => setSelectedEventId(null)}
          onUnauthorized={handleUnauthorized}
          onBookingSuccess={handleBookingSuccess}
          onStaleEventDetected={handleStaleEventDetected}
        />
      ) : null}
    </div>
  );
}
