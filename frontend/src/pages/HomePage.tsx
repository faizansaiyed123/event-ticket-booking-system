import { useCallback, useEffect, useState } from "react";

import { ApiError } from "../api/client";
import { fetchUpcomingEvents } from "../api/events";
import { EventCard } from "../components/EventCard";
import { Navbar } from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import type { EventItem } from "../types/event";

export function HomePage() {
  const { accessToken, logout } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const handleRetry = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    const controller = new AbortController();

    async function loadEvents() {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const items = await fetchUpcomingEvents(accessToken as string, controller.signal);
        if (!controller.signal.aborted) {
          setEvents(items);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          logout("Your session expired. Please sign in again.");
          return;
        }
        if (!controller.signal.aborted) {
          setErrorMessage(
            error instanceof ApiError
              ? error.message
              : "Failed to load upcoming events. Please try again.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadEvents();
    return () => controller.abort();
  }, [accessToken, logout, reloadCount]);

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
              Browse scheduled events, ticket pricing, and live seat availability.
            </p>
          </div>
          {!isLoading && !errorMessage ? (
            <p className="text-sm font-medium text-slate-500">
              {events.length} {events.length === 1 ? "event" : "events"} available
            </p>
          ) : null}
        </div>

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
                className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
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
              Could not load upcoming events
            </h2>
            <p className="mt-1 text-sm text-rose-700">{errorMessage}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              Try again
            </button>
          </div>
        ) : events.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">No upcoming events</h2>
            <p className="mt-2 text-sm text-slate-600">
              There are no scheduled upcoming events right now. Please check back later.
            </p>
          </div>
        ) : (
          <section
            aria-label="Upcoming events list"
            className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
