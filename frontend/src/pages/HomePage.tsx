import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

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
import { useAuth } from "../context/AuthContext";
import type { BookingItem } from "../types/booking";
import type { EventItem, EventSearchFilters } from "../types/event";
import { formatTicketPrice } from "../utils/format";

export function HomePage() {
  const { accessToken, logout } = useAuth();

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
          logout("Your session expired. Please sign in again.");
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
    [accessToken, appliedFilters, logout],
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Upcoming Events
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse, filter, and book upcoming events with live seat availability.
            </p>
          </div>
          {!isLoading && !errorMessage ? (
            <p className="text-sm font-medium text-slate-500">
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
          <div
            role="status"
            className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="font-semibold break-words">
                Booking confirmed for {bookingBanner.event.name}
              </p>
              <p className="mt-0.5 text-emerald-800">
                {bookingBanner.tickets}{" "}
                {bookingBanner.tickets === 1 ? "ticket" : "tickets"} reserved · Total{" "}
                {formatTicketPrice(bookingBanner.total_price)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/bookings"
                className="inline-flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              >
                View My Bookings
              </Link>
              <button
                type="button"
                onClick={() => setBookingBanner(null)}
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
            aria-label="Loading upcoming events"
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            <span className="sr-only">Loading upcoming events...</span>
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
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
              {hasActiveSearch
                ? "Could not search upcoming events"
                : "Could not load upcoming events"}
            </h2>
            <p className="mt-1 text-sm break-words text-rose-700">{errorMessage}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRetry}
                className="min-h-[42px] rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                Try again
              </button>
              {hasActiveSearch ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  Clear Filters
                </button>
              ) : null}
            </div>
          </div>
        ) : events.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              {hasActiveSearch ? "No matching events" : "No upcoming events"}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {hasActiveSearch
                ? "No upcoming events matched your current search filters. Try adjusting or clearing them."
                : "There are no scheduled upcoming events right now. Please check back later."}
            </p>
            {hasActiveSearch ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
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
          onUnauthorized={() => logout("Your session expired. Please sign in again.")}
          onBookingSuccess={handleBookingSuccess}
          onStaleEventDetected={handleStaleEventDetected}
        />
      ) : null}
    </div>
  );
}
