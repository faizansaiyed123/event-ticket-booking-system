import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiError } from "../api/client";
import { fetchUpcomingEvents } from "../api/events";
import { AddSeatsModal } from "../components/admin/AddSeatsModal";
import { DeleteEventDialog } from "../components/admin/DeleteEventDialog";
import { EventFormModal } from "../components/admin/EventFormModal";
import { Navbar } from "../components/Navbar";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import type { EventItem } from "../types/event";
import {
  formatEventDateTime,
  formatTicketPrice,
  getEventAvailability,
} from "../utils/format";

const BADGE_TONE_MAP = {
  available: "success",
  low: "warning",
  sold_out: "danger",
  started: "neutral",
} as const;

export function AdminDashboardPage() {
  const { accessToken, logout } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [eventToEdit, setEventToEdit] = useState<EventItem | null>(null);
  const [eventToAddSeats, setEventToAddSeats] = useState<EventItem | null>(null);
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);

  const loadEvents = useCallback(
    async (signal?: AbortSignal, options: { silent?: boolean } = {}) => {
      if (!accessToken) {
        return;
      }

      if (!options.silent) {
        setIsLoading(true);
        setErrorMessage(null);
      }

      try {
        const items = await fetchUpcomingEvents(accessToken, signal);
        if (!signal?.aborted) {
          setEvents(items);
          setErrorMessage(null);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof ApiError && err.status === 401) {
          logout("Your session expired. Please sign in again.");
          return;
        }
        if (!signal?.aborted && !options.silent) {
          setErrorMessage(
            err instanceof ApiError
              ? err.message
              : "Failed to load admin events. Please try again.",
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
    void loadEvents(controller.signal);
    return () => controller.abort();
  }, [loadEvents, reloadCount]);

  const handleRetry = useCallback(() => {
    setReloadCount((count) => count + 1);
  }, []);

  const handleStaleEventDetected = useCallback(() => {
    void loadEvents(undefined, { silent: true });
  }, [loadEvents]);

  const handleEventSaved = useCallback(
    (savedEvent: EventItem, mode: "create" | "edit") => {
      setEvents((current) => {
        if (mode === "create") {
          return [...current, savedEvent].sort(
            (a, b) => Date.parse(a.start_time) - Date.parse(b.start_time),
          );
        }
        return current.map((item) => (item.id === savedEvent.id ? savedEvent : item));
      });
      setIsCreateOpen(false);
      setEventToEdit(null);
      setStatusBanner(
        mode === "create"
          ? `Event "${savedEvent.name}" created (${savedEvent.event_code}).`
          : `Event "${savedEvent.name}" updated successfully.`,
      );
      void loadEvents(undefined, { silent: true });
    },
    [loadEvents],
  );

  const handleSeatsAdded = useCallback(
    (updatedEvent: EventItem, addedSeats: number) => {
      setEvents((current) =>
        current.map((item) => (item.id === updatedEvent.id ? updatedEvent : item)),
      );
      setEventToAddSeats(null);
      setStatusBanner(
        `Added ${addedSeats} ${addedSeats === 1 ? "seat" : "seats"} to "${updatedEvent.name}". Available seats: ${updatedEvent.seats_available} / ${updatedEvent.total_seats}.`,
      );
    },
    [],
  );

  const handleEventDeleted = useCallback((deletedEvent: EventItem) => {
    setEvents((current) => current.filter((item) => item.id !== deletedEvent.id));
    setEventToDelete(null);
    setStatusBanner(`Event "${deletedEvent.name}" deleted.`);
  }, []);

  const stats = useMemo(() => {
    const totalSeats = events.reduce((sum, item) => sum + item.total_seats, 0);
    const availableSeats = events.reduce((sum, item) => sum + item.seats_available, 0);
    const soldOutCount = events.filter((item) => item.seats_available <= 0).length;
    return {
      totalEvents: events.length,
      totalSeats,
      availableSeats,
      soldOutCount,
    };
  }, [events]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wide text-indigo-600 uppercase">
              Administration
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Admin Event Management
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create upcoming events, edit details, expand seat capacity, or remove events.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="min-h-[44px] shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 focus:outline-none"
          >
            Create Event
          </button>
        </div>

        <section
          aria-label="Event inventory summary"
          className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Upcoming Events</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{stats.totalEvents}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Available Seats</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">
              {stats.availableSeats}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Total Capacity</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{stats.totalSeats}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Sold Out</p>
            <p className="mt-1 text-2xl font-bold text-rose-700">{stats.soldOutCount}</p>
          </div>
        </section>

        {statusBanner ? (
          <div
            role="status"
            className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="min-w-0 font-medium break-words">{statusBanner}</p>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="min-h-[40px] shrink-0 self-start rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 focus:ring-2 focus:ring-emerald-600 focus:outline-none sm:self-auto"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {isLoading ? (
          <div
            role="status"
            aria-label="Loading admin events"
            className="mt-8 space-y-3"
          >
            <span className="sr-only">Loading admin events...</span>
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="mt-3 h-4 w-2/3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-rose-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-base font-semibold text-rose-800">
              Could not load admin events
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
        ) : events.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              No upcoming events found
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Create your first event to start selling tickets.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="mt-5 min-h-[44px] rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              Create Event
            </button>
          </div>
        ) : (
          <section aria-label="Managed upcoming events" className="mt-8 space-y-4">
            {events.map((event) => {
              const availability = getEventAvailability(event);
              return (
                <article
                  key={event.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {event.event_code}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 capitalize">
                          {event.category}
                        </span>
                        <StatusBadge
                          tone={BADGE_TONE_MAP[availability.tone]}
                          label={availability.label}
                        />
                      </div>

                      <h2 className="mt-2.5 text-lg font-bold break-words text-slate-900">
                        {event.name}
                      </h2>

                      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="min-w-0">
                          <dt className="text-xs font-medium text-slate-500">Venue</dt>
                          <dd className="mt-0.5 break-words font-medium text-slate-800">
                            {event.venue}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs font-medium text-slate-500">
                            Date & Time
                          </dt>
                          <dd className="mt-0.5 font-medium text-slate-800">
                            {formatEventDateTime(event.start_time)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500">
                            Ticket Price
                          </dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {formatTicketPrice(event.ticket_price)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500">
                            Available / Total Seats
                          </dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">
                            {event.seats_available} / {event.total_seats}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 lg:shrink-0 lg:border-t-0 lg:pt-0">
                      <button
                        type="button"
                        onClick={() => setEventToEdit(event)}
                        aria-label={`Edit ${event.name}`}
                        className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none sm:flex-none"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setEventToAddSeats(event)}
                        aria-label={`Add seats to ${event.name}`}
                        className="min-h-[44px] flex-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none sm:flex-none"
                      >
                        Add Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => setEventToDelete(event)}
                        aria-label={`Delete ${event.name}`}
                        className="min-h-[44px] flex-1 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:ring-2 focus:ring-rose-500 focus:outline-none sm:flex-none"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {isCreateOpen && accessToken ? (
        <EventFormModal
          mode="create"
          accessToken={accessToken}
          onClose={() => setIsCreateOpen(false)}
          onUnauthorized={() => logout("Your session expired. Please sign in again.")}
          onSuccess={handleEventSaved}
          onStaleEventDetected={handleStaleEventDetected}
        />
      ) : null}

      {eventToEdit && accessToken ? (
        <EventFormModal
          key={eventToEdit.id}
          mode="edit"
          event={eventToEdit}
          accessToken={accessToken}
          onClose={() => setEventToEdit(null)}
          onUnauthorized={() => logout("Your session expired. Please sign in again.")}
          onSuccess={handleEventSaved}
          onStaleEventDetected={handleStaleEventDetected}
        />
      ) : null}

      {eventToAddSeats && accessToken ? (
        <AddSeatsModal
          key={eventToAddSeats.id}
          event={eventToAddSeats}
          accessToken={accessToken}
          onClose={() => setEventToAddSeats(null)}
          onUnauthorized={() => logout("Your session expired. Please sign in again.")}
          onSuccess={handleSeatsAdded}
          onStaleEventDetected={handleStaleEventDetected}
        />
      ) : null}

      {eventToDelete && accessToken ? (
        <DeleteEventDialog
          key={eventToDelete.id}
          event={eventToDelete}
          accessToken={accessToken}
          onClose={() => setEventToDelete(null)}
          onUnauthorized={() => logout("Your session expired. Please sign in again.")}
          onSuccess={handleEventDeleted}
          onStaleEventDetected={handleStaleEventDetected}
        />
      ) : null}
    </div>
  );
}
