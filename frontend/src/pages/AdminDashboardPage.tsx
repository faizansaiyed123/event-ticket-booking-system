import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import { fetchUpcomingEvents } from "../api/events";
import { AddSeatsModal } from "../components/admin/AddSeatsModal";
import { DeleteEventDialog } from "../components/admin/DeleteEventDialog";
import { EventFormModal } from "../components/admin/EventFormModal";
import { Navbar } from "../components/Navbar";
import { StatusBadge } from "../components/StatusBadge";
import { AlertBanner } from "../components/ui/AlertBanner";
import {
  DANGER_OUTLINE_BUTTON_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  SUBTLE_ACCENT_BUTTON_CLASS,
  SURFACE_CARD_CLASS,
} from "../components/ui/uiClasses";
import { useAuth } from "../context/AuthContext";
import type { EventItem } from "../types/event";
import {
  formatEventDateTime,
  formatTicketPrice,
  getEventAvailability,
  getEventCalendarStamp,
} from "../utils/format";

const BADGE_TONE_MAP = {
  available: "success",
  low: "warning",
  sold_out: "danger",
  started: "neutral",
} as const;

export function AdminDashboardPage() {
  const { accessToken, logout } = useAuth();
  const navigate = useNavigate();

  const handleUnauthorized = useCallback(() => {
    logout("Your session expired. Please sign in again.");
    navigate("/login", { replace: true });
  }, [logout, navigate]);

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
          handleUnauthorized();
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
    [accessToken, handleUnauthorized],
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
    <div className="min-h-screen bg-[#F7F5F0] text-zinc-900">
      <Navbar />

      <main className="animate-fade-up mx-auto max-w-7xl overflow-x-hidden px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-[#E6E1D8] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#D94E28] uppercase">
              Administration
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-[-0.03em] text-zinc-900 sm:text-4xl">
              Admin Event Management
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600 sm:text-base">
              Create upcoming events, update schedules and pricing, expand capacity, or remove shows.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className={`${PRIMARY_BUTTON_CLASS} shrink-0 self-start sm:self-auto`}
          >
            Create Event
          </button>
        </div>

        <section
          aria-label="Event inventory summary"
          className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
        >
          <div className={`${SURFACE_CARD_CLASS} p-4`}>
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              Upcoming Events
            </p>
            <p className="tabular-nums mt-1.5 text-2xl font-bold tracking-[-0.02em] text-zinc-900">
              {stats.totalEvents}
            </p>
          </div>
          <div className={`${SURFACE_CARD_CLASS} p-4`}>
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              Available Seats
            </p>
            <p className="tabular-nums mt-1.5 text-2xl font-bold tracking-[-0.02em] text-emerald-800">
              {stats.availableSeats}
            </p>
          </div>
          <div className={`${SURFACE_CARD_CLASS} p-4`}>
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              Total Capacity
            </p>
            <p className="tabular-nums mt-1.5 text-2xl font-bold tracking-[-0.02em] text-zinc-900">
              {stats.totalSeats}
            </p>
          </div>
          <div className={`${SURFACE_CARD_CLASS} p-4`}>
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              Sold Out
            </p>
            <p className="tabular-nums mt-1.5 text-2xl font-bold tracking-[-0.02em] text-rose-700">
              {stats.soldOutCount}
            </p>
          </div>
        </section>

        {statusBanner ? (
          <AlertBanner
            tone="success"
            className="mt-6"
            action={
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="min-h-[40px] rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              >
                Dismiss
              </button>
            }
          >
            {statusBanner}
          </AlertBanner>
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
                className={`${SURFACE_CARD_CLASS} h-32 animate-pulse p-5`}
              >
                <div className="h-5 w-44 rounded bg-[#EFECE6]" />
                <div className="mt-3 h-4 w-2/3 rounded bg-[#F5F2EC]" />
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <AlertBanner
            tone="error"
            title="Could not load admin events"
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
        ) : events.length === 0 ? (
          <div className={`${SURFACE_CARD_CLASS} mt-8 p-10 text-center`}>
            <h2 className="text-lg font-bold tracking-[-0.015em] text-zinc-900">
              No upcoming events found
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
              Create your first event to publish tickets for attendees.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className={`${PRIMARY_BUTTON_CLASS} mt-5`}
            >
              Create Event
            </button>
          </div>
        ) : (
          <section aria-label="Managed upcoming events" className="mt-8 space-y-4">
            {events.map((event) => {
              const availability = getEventAvailability(event);
              const calendarStamp = getEventCalendarStamp(event.start_time);

              return (
                <article
                  key={event.id}
                  className={`${SURFACE_CARD_CLASS} p-5 transition hover:border-[#CFC6B8]`}
                >
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      {calendarStamp ? (
                        <div
                          aria-hidden="true"
                          className="hidden h-12 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-[#E6E1D8] bg-[#FAF8F5] text-center sm:flex"
                        >
                          <span className="text-[10px] font-bold tracking-wider text-[#D94E28]">
                            {calendarStamp.month}
                          </span>
                          <span className="tabular-nums text-base leading-tight font-bold text-zinc-900">
                            {calendarStamp.day}
                          </span>
                        </div>
                      ) : null}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-md border border-[#E6E1D8] bg-[#FAF8F5] px-2 py-0.5 font-mono text-xs font-semibold text-zinc-800">
                            {event.event_code}
                          </span>
                          <span className="inline-flex items-center rounded-md bg-[#F4F1EA] px-2 py-0.5 text-xs font-semibold text-zinc-700 capitalize">
                            {event.category}
                          </span>
                          <StatusBadge
                            tone={BADGE_TONE_MAP[availability.tone]}
                            label={availability.label}
                          />
                        </div>

                        <h2 className="mt-2.5 text-lg font-bold tracking-[-0.015em] break-words text-zinc-900">
                          {event.name}
                        </h2>

                        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm text-zinc-600 sm:grid-cols-2 xl:grid-cols-4">
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                              Venue
                            </dt>
                            <dd className="mt-0.5 font-medium break-words text-zinc-900">
                              {event.venue}
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                              Date & Time
                            </dt>
                            <dd className="tabular-nums mt-0.5 font-medium text-zinc-900">
                              {formatEventDateTime(event.start_time)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                              Ticket Price
                            </dt>
                            <dd className="tabular-nums mt-0.5 font-bold text-zinc-900">
                              {formatTicketPrice(event.ticket_price)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                              Available / Total Seats
                            </dt>
                            <dd className="tabular-nums mt-0.5 font-bold text-zinc-900">
                              {event.seats_available} / {event.total_seats}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[#DFD8CC] pt-4 lg:shrink-0 lg:border-t-0 lg:pt-0">
                      <button
                        type="button"
                        onClick={() => setEventToEdit(event)}
                        aria-label={`Edit ${event.name}`}
                        className={`${SECONDARY_BUTTON_CLASS} flex-1 sm:flex-none`}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setEventToAddSeats(event)}
                        aria-label={`Add seats to ${event.name}`}
                        className={`${SUBTLE_ACCENT_BUTTON_CLASS} flex-1 sm:flex-none`}
                      >
                        Add Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => setEventToDelete(event)}
                        aria-label={`Delete ${event.name}`}
                        className={`${DANGER_OUTLINE_BUTTON_CLASS} flex-1 sm:flex-none`}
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
          onUnauthorized={handleUnauthorized}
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
          onUnauthorized={handleUnauthorized}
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
          onUnauthorized={handleUnauthorized}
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
          onUnauthorized={handleUnauthorized}
          onSuccess={handleEventDeleted}
          onStaleEventDetected={handleStaleEventDetected}
        />
      ) : null}
    </div>
  );
}
